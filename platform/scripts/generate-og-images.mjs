// Builds the 1200×630 social preview cards in public/og/ from the atlas:
// the rendered poster for the site card, and each world on its stage
// (scripts/og-stages/) for project pages. FL-MCP and APEI have their own cards,
// made by scripts/showcase-cards.py. Run after scripts/capture-atlas-assets.py:
//   node scripts/generate-og-images.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = (...p) => path.join(root, 'public', ...p)
const W = 1200
const H = 630

const CARDS = [
  { file: 'default', title: 'CrownCode', line: 'Sound · Data · Web' },
  { file: 'ai-music-detection', world: 'ai-music-detection', title: 'AURIS', line: 'AI Music Detection' },
  { file: 'data-manipulation', world: 'ml-toolkit', title: 'ML Toolkit', line: 'Audio Dataset Tools' },
  { file: 'creator-studio', world: 'ai-music-detection', title: 'Creator Studio', line: 'Tempo & Key-Matched Remix' },
  { file: 'crown-commend', world: 'crown-commend', title: 'Crown Commend', line: 'YouTube Comment Writer' },
  { file: 'crown-fortune', world: 'crown-fortune', title: 'Crown Destiny', line: 'Daily Fortune' },
  { file: 'crown-dreams', world: 'crown-dreams', title: 'Crown Dreams', line: 'Dream Journal' },
  { file: 'crown-vote', world: 'crown-vote', title: 'VOTRYX', line: 'Desktop Voting Automation' },
  { file: 'noir-grain', world: 'noir-grain', title: 'Noir & Grain', line: 'Cinematic Restaurant Template' },
]

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function overlay({ title, line }) {
  // One word to a line, so that the title stays clear of the globe.
  const words = title.replace(' & ', ' &\u00a0').split(' ')
  const size = words.length > 1 ? 96 : 112
  const last = 238 + size + (words.length > 1 ? 94 : 24)
  return Buffer.from(`
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="shade" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#0b0a08" stop-opacity="0.94"/>
      <stop offset="0.36" stop-color="#0b0a08" stop-opacity="0.6"/>
      <stop offset="0.62" stop-color="#0b0a08" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" x2="1">
      <stop offset="0" stop-color="#f3dca0"/>
      <stop offset="1" stop-color="#c99347"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#shade)"/>
  <rect x="72" y="222" width="64" height="3" fill="url(#gold)"/>
  <text font-family="Georgia, 'Times New Roman', serif" font-size="${size}" fill="#f4ede3" letter-spacing="-1">${words.map((word, i) => `<tspan x="72" y="${last - (words.length - 1 - i) * 94}">${escape(word)}</tspan>`).join('')}</text>
  <text x="74" y="${last + 56}" font-family="Georgia, 'Times New Roman', serif" font-size="32" font-style="italic" fill="#e7c77a">${escape(line)}</text>
  <text x="74" y="${H - 58}" font-family="Georgia, 'Times New Roman', serif" font-size="26" fill="#d6c8b6" letter-spacing="2">CROWNCODE · hasan-arthur-altuntas.xyz</text>
</svg>`)
}

fs.mkdirSync(pub('og'), { recursive: true })

const circle = Buffer.from('<svg width="112" height="112"><circle cx="56" cy="56" r="56"/></svg>')
const logo = await sharp(pub('logo-main.png'))
  .resize(112, 112)
  .composite([{ input: circle, blend: 'dest-in' }])
  .png()
  .toBuffer()

for (const card of CARDS) {
  const layers = [{ input: overlay(card), top: 0, left: 0 }, { input: logo, top: 64, left: 68 }]
  const background = await sharp(card.world ? path.join(root, 'scripts', 'og-stages', `${card.world}.webp`) : pub('images/atlas/scene.webp'))
    .resize(W, H, { fit: 'cover', position: 'right' })
    .toBuffer()
  const out = pub('og', `${card.file}.jpg`)
  await sharp(background)
    .composite(layers)
    .jpeg({ quality: 82, progressive: true, mozjpeg: true })
    .toFile(out)
  console.log(`${path.relative(root, out)}  ${(fs.statSync(out).size / 1024).toFixed(0)} KB`)
}
