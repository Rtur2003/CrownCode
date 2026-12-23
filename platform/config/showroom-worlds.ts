/**
 * Showroom worlds, how each project looks and sits in the homepage atlas.
 *
 * Every entry in PRODUCT_CATALOG becomes a world automatically. Worlds are
 * placed along a tilted helix that recedes into depth (−Z), one turn step per
 * project, so a new project simply becomes the next world further down the
 * route. A project without a hand-tuned look gets a stable palette derived
 * from its id, so the atlas never needs a new image to grow.
 */

import { PRODUCT_CATALOG, type ProductEntry } from '@/config/product-catalog'

export type RingStyle = 'grooves' | 'wheel' | 'dust'

export interface WorldLook {
  /** Deep surface, mid surface and engraved-line / highlight colors. */
  base: string
  mid: string
  accent: string
  /** Thin atmosphere rim. */
  atmosphere: string
  /** 0 = rocky/marbled, 1 = strongly banded gas giant. */
  bands: number
  /** Noise frequency of the surface pattern. */
  detail: number
  /** Strength of the glowing engraved contour lines (the site's brass-engraving motif). */
  lines: number
  /** Specular gloss (lacquer, glass). */
  gloss: number
  /** Relative planet size. */
  size: number
  /** Axial spin, radians per second. */
  spin: number
  ring?: RingStyle
  /** Short sector label shown in the atlas HUD. */
  sector: { tr: string; en: string }
}

const LOOKS: Record<string, WorldLook> = {
  // Black lacquer disc with copper grooves → a glossy dark giant with a vinyl ring.
  'ai-music-detection': {
    base: '#0d0b0a', mid: '#3a2618', accent: '#e0a15a', atmosphere: '#d99a55',
    bands: 0.85, detail: 2.2, lines: 0.55, gloss: 0.9, size: 1.45, spin: 0.09, ring: 'grooves',
    sector: { tr: 'Müzik analizi', en: 'Music analysis' },
  },
  // Tape and machined brass → striated bronze.
  'ml-toolkit': {
    base: '#1b140d', mid: '#6a4a26', accent: '#f0c47c', atmosphere: '#c9974f',
    bands: 0.6, detail: 3.4, lines: 0.75, gloss: 0.25, size: 1.1, spin: 0.14,
    sector: { tr: 'Ses veri setleri', en: 'Audio datasets' },
  },
  // Engraved brass wheel → golden world wearing a segmented wheel ring.
  'crown-fortune': {
    base: '#2a1b0a', mid: '#9a6a2c', accent: '#ffd98a', atmosphere: '#f0b95e',
    bands: 0.2, detail: 2.6, lines: 0.6, gloss: 0.45, size: 1.25, spin: 0.12, ring: 'wheel',
    sector: { tr: 'Şans çarkı', en: 'Fortune wheel' },
  },
  // Smoky quartz with amethyst traces.
  'crown-dreams': {
    base: '#120d18', mid: '#4a3560', accent: '#d7b8ff', atmosphere: '#a88bd6',
    bands: 0.15, detail: 1.8, lines: 0.5, gloss: 0.7, size: 1.15, spin: 0.07,
    sector: { tr: 'Rüya analizi', en: 'Dream analysis' },
  },
  // Oxblood shellac.
  'crown-commend': {
    base: '#1a0908', mid: '#6b1f18', accent: '#f08c62', atmosphere: '#c9573d',
    bands: 0.7, detail: 2.8, lines: 0.45, gloss: 0.55, size: 1.05, spin: 0.16,
    sector: { tr: 'YouTube yorumları', en: 'YouTube comments' },
  },
  // Olive enamel voting dial.
  'crown-vote': {
    base: '#10140b', mid: '#465a2a', accent: '#d9e29a', atmosphere: '#9fb465',
    bands: 0.35, detail: 3.0, lines: 0.65, gloss: 0.35, size: 1.0, spin: 0.2, ring: 'dust',
    sector: { tr: 'Oylama otomasyonu', en: 'Voting automation' },
  },
  // Coffee-glazed ceramic.
  'noir-grain': {
    base: '#140d08', mid: '#5b3a22', accent: '#f3dcb8', atmosphere: '#b9865a',
    bands: 0.05, detail: 5.0, lines: 0.35, gloss: 0.3, size: 1.05, spin: 0.1,
    sector: { tr: 'Restoran sitesi', en: 'Restaurant website' },
  },
  // Glowing DAW mixer console with amber neon and analog fader etchings.
  'fl-mcp': {
    base: '#0c0a09', mid: '#422006', accent: '#f59e0b', atmosphere: '#d97706',
    bands: 0.75, detail: 3.2, lines: 0.8, gloss: 0.65, size: 1.35, spin: 0.12, ring: 'grooves',
    sector: { tr: 'Müzik prodüksiyonu', en: 'Music production' },
  },
  // Smoked glass lens with circuit etchings.
  kognita: {
    base: '#0a0f12', mid: '#27414a', accent: '#9ee7f0', atmosphere: '#6fb7c4',
    bands: 0.1, detail: 2.4, lines: 0.9, gloss: 1.0, size: 0.95, spin: 0.11,
    sector: { tr: 'Etkinlik takibi', en: 'Activity tracking' },
  },
  // Green press enamel, ruled like lines of type and marked in red pencil.
  'prompt-library': {
    base: '#0a110e', mid: '#2b5445', accent: '#ff8a6b', atmosphere: '#6fa38f',
    bands: 0.95, detail: 2.4, lines: 0.7, gloss: 0.4, size: 1.1, spin: 0.09, ring: 'wheel',
    sector: { tr: 'Kod denetimi', en: 'Code proofreading' },
  },
}

/** Stable 32-bit hash of a string (FNV-1a). */
function hash(id: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(c * 255).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

/** A warm, on-palette look for projects that don't have a tuned one yet. */
export function derivedLook(id: string): WorldLook {
  const h = hash(id)
  const hue = 18 + (h % 38) // stays in the amber to ochre family
  const r = (shift: number) => ((h >>> shift) & 0xff) / 255
  return {
    base: hsl(hue, 0.35, 0.06),
    mid: hsl(hue, 0.45, 0.24 + r(8) * 0.1),
    accent: hsl(hue + 8, 0.85, 0.72),
    atmosphere: hsl(hue + 4, 0.6, 0.55),
    bands: r(16) * 0.8,
    detail: 2 + r(24) * 3,
    lines: 0.4 + r(4) * 0.4,
    gloss: r(12) * 0.6,
    size: 0.95 + r(20) * 0.35,
    spin: 0.08 + r(2) * 0.1,
    ...(r(28) > 0.7 ? { ring: 'dust' as const } : {}),
    // No hand-written label: worldSector() falls back to the project's own `stats` text.
    sector: { tr: '', en: '' },
  }
}

/** Short display name of a world (the catalog title without its subtitle). */
export function worldName(entry: Pick<ProductEntry, 'id'>, title: string): string {
  const own = PRODUCT_CATALOG.find(candidate => candidate.id === entry.id)?.name
  // Catalog titles read "Name: what it does"; the world is just the name.
  return own ?? title.split(/:\s| - /)[0]
}

/** The short kind-of-thing label of a world: its hand-written sector, else the `stats` line from its locale text. */
export function worldSector(entry: Pick<ProductEntry, 'id' | 'localeKey'>, language: 'en' | 'tr', stats: string): string {
  return worldLook(entry).sector[language] || stats
}

/** Worlds that have a rendered thumbnail (`scripts/capture-atlas-assets.py`); a test checks this against the files. */
export const RENDERED_WORLDS: ReadonlySet<string> = new Set([
  'ai-music-detection', 'ml-toolkit', 'crown-fortune', 'crown-dreams', 'crown-commend', 'crown-vote', 'noir-grain', 'fl-mcp', 'kognita', 'prompt-library',
])

/** The planet picture of a world; a project that has none yet gets the generic one, so a new project never shows a broken image. */
export function worldImage(id: string): string {
  return RENDERED_WORLDS.has(id) ? `/images/atlas/world-${id}.webp` : '/images/showroom/planet-generic.webp'
}

export function worldLook(entry: Pick<ProductEntry, 'id'>): WorldLook {
  return LOOKS[entry.id] ?? derivedLook(entry.id)
}

/** How far apart consecutive worlds sit along the route. */
export const WORLD_SPACING = 11

export interface WorldPlacement {
  position: [number, number, number]
  /** Axial tilt of the planet (radians, around X then Z). */
  tilt: [number, number]
}

/**
 * Position of the n-th world on the helix. Pure function of the index, so
 * adding a project never moves the existing ones.
 */
export function worldPlacement(index: number): WorldPlacement {
  const angle = 0.55 + index * 1.28
  const radial = 5.4 + (index % 3) * 0.7
  return {
    position: [
      Math.cos(angle) * radial,
      Math.sin(angle) * radial * 0.62,
      -7 - index * WORLD_SPACING,
    ],
    tilt: [0.25 + ((index * 37) % 10) * 0.035, -0.2 + ((index * 53) % 10) * 0.04],
  }
}
