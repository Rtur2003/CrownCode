"""Render the social cards of the pages that open with a 3D model.

Sets the page's own still image and typeface on a 1200x630 card, once per
language. Run after the stills or a page's headline change:
  python scripts/showcase-cards.py [output folder, default public/og]
Writes <file>.jpg (Turkish, the default language) and <file>-en.jpg.
Requires playwright (python) with Chromium; no server is needed.
"""
import html
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'public' / 'og'

CARDS = [
    {'file': 'fl-mcp', 'title': 'FL-MCP', 'still': 'images/fl-mcp/console-{lang}.webp', 'page': 'flMcpPage',
     'ground': '#0b0807', 'glow': '#3a2413', 'ink': '#f6eee2', 'accent': '#f2a24a', 'size': 118, 'top': 74, 'box': 'left:372px;top:136px;width:900px'},
    {'file': 'prompt-library', 'title': 'APEI', 'still': 'images/apei/press-{lang}.webp', 'page': 'apeiPage',
     'ground': '#080b09', 'glow': '#17281f', 'ink': '#f3f1e8', 'accent': '#ff8a6b', 'size': 146, 'top': 128, 'box': 'left:420px;top:2px;width:884px'},
]

PAGE = """<!doctype html><html lang="{lang}"><meta charset="utf-8"><style>
@font-face {{ font-family: Fell; src: url('{fonts}/im-fell-double-pica-regular.woff2'); }}
@font-face {{ font-family: Portmanteau; src: url('{fonts}/portmanteau-regular.woff2'); }}
* {{ margin: 0; box-sizing: border-box; }}
body {{ position: relative; width: 1200px; height: 630px; overflow: hidden; color: {ink};
  background: radial-gradient(58% 74% at 70% 50%, {glow}, transparent 78%), {ground}; font-family: Fell, serif; }}
img.still {{ position: absolute; {box}; }}
.text {{ position: absolute; left: 68px; top: {top}px; width: 400px; }}
h1 {{ font: 400 {size}px/0.95 Portmanteau, Fell, serif; white-space: nowrap; }}
p {{ margin-top: 20px; font-size: 45px; line-height: 1.08; color: {accent}; text-wrap: balance; }}
.site {{ position: absolute; left: 70px; bottom: 50px; display: flex; align-items: center; gap: 16px; font-size: 29px; }}
.site img {{ width: 50px; height: 50px; border-radius: 50%; }}
</style><img class="still" src="{still}"><div class="text"><h1>{title}</h1><p>{line}</p></div>
<div class="site"><img src="{logo}">{site}</div></html>"""


def uri(path: str) -> str:
    return (ROOT / 'public' / path).as_uri()


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 1200, 'height': 630})
    work = OUT / '_card.html'
    for lang in ('tr', 'en'):
        copy = json.loads((ROOT / 'locales' / f'{lang}.json').read_text(encoding='utf-8'))
        for card in CARDS:
            fields = {key: card[key] for key in ('ground', 'glow', 'ink', 'accent', 'size', 'top', 'box', 'title')}
            work.write_text(PAGE.format(
                lang=lang, fonts=uri('fonts'), logo=uri('logo-main.png'), still=uri(card['still'].format(lang=lang)),
                site='CrownCode', line=html.escape(copy[card['page']]['stage']['line']), **fields), encoding='utf-8')
            page.goto(work.as_uri(), wait_until='load')
            page.evaluate('document.fonts.ready')
            target = OUT / (card['file'] + ('' if lang == 'tr' else f'-{lang}') + '.jpg')
            page.screenshot(path=str(target), type='jpeg', quality=88)
            print(f'{target.name}  {target.stat().st_size // 1024} KB')
    work.unlink()
    browser.close()
