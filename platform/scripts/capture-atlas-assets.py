"""Render the atlas poster images and the cut-out picture of each world from the live scene.

The homepage scene has a deterministic capture mode (`/?atlas-capture`):
the camera follows the scroll position without damping and time comes from
`window.__atlas.time`, so every render is reproducible. With
`window.__atlas.solo` it draws one world alone on a plain ground; two shots, on
black and on white, give the transparency.

Usage (dev or prod server running, from platform/):
  python scripts/capture-atlas-assets.py http://localhost:3000 public [world id ...]
With world ids it renders only those pictures. Otherwise it writes
public/images/atlas/scene.webp, scene-portrait.webp and every
globe-<id>.webp. For the share cards it also writes each world on its stage to
scripts/og-stages/<id>.webp; run scripts/generate-og-images.mjs after it. Requires Python Playwright (`playwright install chromium`),
Pillow and NumPy.

Browsers keep these pictures for a week. After a redesign give them new names,
or returning visitors see the old globes next to the new scene.
"""
import io
import os
import sys
import time

import numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image
base, pub, only = sys.argv[1], sys.argv[2], sys.argv[3:]
SIZE = 512
STAGES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'og-stages')
# The moment that shows a world best, where the default is not it: these two sway, and here they face the camera.
MOMENT = {'noir-grain': 28.0, 'prompt-library': 34.0}
HIDE = """header.header, [class*=panel], [class*=strip], [class*=labels], [class*=scrim], nextjs-portal, .skip-link { display: none !important; }
[class*=poster] { display: none !important; }"""

def open_page(b, w, h, dpr):
    pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
    # The sponsor window would cover the scene.
    pg.add_init_script("localStorage.setItem('cc_sponsor_prompt_v1', String(Date.now() + 1e9))")
    pg.goto(base + '/?atlas-capture', wait_until='load', timeout=120000)
    pg.add_style_tag(content=HIDE)
    pg.wait_for_selector('[class*=canvasReady]', timeout=120000)
    info = pg.evaluate("""() => { const j = document.querySelector('#products'); return { top: j.getBoundingClientRect().top + scrollY, dist: j.offsetHeight - innerHeight, stations: j.querySelectorAll('[class*=snap]').length } }""")
    return pg, info

def go(pg, info, k, t=4.0):
    y = info['top'] + k / (info['stations'] - 1) * info['dist']
    pg.evaluate(f'window.__atlas.time = {t}; window.scrollTo({{ top: {y}, behavior: "instant" }})')
    settle(pg)
    time.sleep(0.6)

def settle(pg):
    # Wait for frames, not for time: a software renderer can need seconds for one.
    pg.evaluate('async () => { for (let i = 0; i < 6; i++) { await new Promise(requestAnimationFrame) } }')

def shot(pg):
    # When the graphics card drops the scene, the page falls back to the still.
    if not pg.query_selector('[class*=canvasReady]'):
        sys.exit('The scene stopped while it was rendered. Close other programs that use the graphics card and run this again.')
    return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')

def save(image, name, quality, folder=os.path.join(pub, 'images', 'atlas')):
    image.save(os.path.join(folder, name), quality=quality, method=6)

def cut_out(pg, i):
    """World `i` on nothing: what differs between a black and a white ground is how clear it is."""
    grounds = []
    for ground in ('#000000', '#ffffff'):
        pg.evaluate(f"window.__atlas.solo = {{ index: {i}, ground: '{ground}' }}")
        settle(pg)
        grounds.append(np.asarray(shot(pg), dtype=np.float32) / 255)
    pg.evaluate('window.__atlas.solo = undefined')
    black, white = grounds
    alpha = np.clip(1 - (white - black).mean(axis=2, keepdims=True), 0, 1)
    color = np.clip(black / np.maximum(alpha, 1e-3), 0, 1)
    picture = Image.fromarray((np.concatenate([color, alpha], axis=2) * 255).round().astype(np.uint8), 'RGBA')
    left, top, right, bottom = Image.fromarray((alpha[..., 0] > 0.04).astype(np.uint8) * 255).getbbox()
    half = max(right - left, bottom - top) / 2 * 1.03
    x, y = (left + right) / 2, (top + bottom) / 2
    # Premultiplied while scaling, so that no dark or light fringe appears.
    return picture.crop((round(x - half), round(y - half), round(x + half), round(y + half))).convert('RGBa').resize((SIZE, SIZE), Image.LANCZOS).convert('RGBA')

with sync_playwright() as p:
    # A window off screen: without one, Chrome queues frames faster than a small graphics card draws them.
    b = p.chromium.launch(headless=False, args=['--window-position=-4000,0', '--hide-scrollbars', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'])
    # Wide enough for the parts around a globe, which stands right of the middle.
    pg, info = open_page(b, 1280, 800, 1.25)
    ids = pg.evaluate("() => [...document.querySelectorAll('[class*=indexList] a[id^=project-]')].map(a => a.id.replace('project-', ''))")
    for i, wid in enumerate(ids):
        if only and wid not in only:
            continue
        go(pg, info, i + 1, MOMENT.get(wid, 4.0))
        save(cut_out(pg, i), f'globe-{wid}.webp', 84)
        print(wid)
    pg.close()
    os.makedirs(STAGES, exist_ok=True)
    pg, info = open_page(b, 1200, 630, 1)
    for i, wid in enumerate(ids):
        if only and wid not in only:
            continue
        go(pg, info, i + 1, MOMENT.get(wid, 4.0))
        save(shot(pg), f'{wid}.webp', 90, STAGES)
    pg.close()
    if not only:
        for name, w, h, dpr in (('scene.webp', 1920, 1080, 1), ('scene-portrait.webp', 390, 844, 2.5)):
            pg, info = open_page(b, w, h, dpr)
            go(pg, info, 0)
            save(shot(pg), name, 80)
            pg.close()
    b.close()
print('done')
