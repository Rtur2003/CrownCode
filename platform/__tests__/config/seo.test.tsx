import fs from 'fs'
import path from 'path'
import React from 'react'
import { render } from '@testing-library/react'
import {
  INDEXABLE_ROUTES,
  NOINDEX_ROUTES,
  SITE_URL,
  localizedUrl,
  normalizePath,
} from '@/config/site'
import { evaluateRequestPolicy } from '@/config/request-policy'
import { buildSitemap } from '@/config/sitemap'
import { buildLlmsTxt } from '@/config/llms'
import { internalProjects } from '@/config/product-catalog'
import en from '@/locales/en.json'
import tr from '@/locales/tr.json'

const mockRouter = { pathname: '/', asPath: '/', locale: 'tr', query: {}, isReady: true, push: jest.fn(), replace: jest.fn() }

jest.mock('next/router', () => ({ useRouter: () => mockRouter }))
jest.mock('next/head', () => function Head({ children }: { children: React.ReactNode }) {
  return <>{children}</>
})
jest.mock('@/components/Layout/Header', () => ({ Header: () => null }))
jest.mock('@/components/Layout/Footer', () => ({ Footer: () => null }))

const PAGES_DIR = path.join(__dirname, '..', '..', 'pages')

function pageRoutes(dir = PAGES_DIR, prefix = ''): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return entry.name === 'api' ? [] : pageRoutes(path.join(dir, entry.name), `${prefix}/${entry.name}`)
    }
    if (!/\.tsx?$/.test(entry.name)) {return []}
    const name = entry.name.replace(/\.tsx?$/, '')
    if (['_app', '_document', 'sitemap.xml', 'llms.txt'].includes(name)) {return []}
    return [name === 'index' ? prefix || '/' : `${prefix}/${name}`]
  })
}

function setRoute(pathname: string, locale: 'tr' | 'en') {
  mockRouter.pathname = pathname
  mockRouter.asPath = pathname
  mockRouter.locale = locale
}

async function renderLayout(props: Record<string, unknown> = {}) {
  const { LanguageProvider } = await import('@/context/LanguageContext')
  const { MainLayout } = await import('@/components/Layout/MainLayout')
  return render(
    <LanguageProvider>
      <MainLayout title="Crown Dreams - Journal" description="Dream journal" {...props}>
        <p>content</p>
      </MainLayout>
    </LanguageProvider>,
  )
}

describe('route classification', () => {
  it('lists every page as either indexable or noindex', () => {
    const known = new Set<string>([...INDEXABLE_ROUTES.map((r) => r.path), ...NOINDEX_ROUTES])
    const unclassified = pageRoutes().filter((route) => !known.has(route))
    expect(unclassified).toEqual([])
  })

  it('never lists a route as both indexable and noindex', () => {
    const noindex = new Set<string>(NOINDEX_ROUTES)
    expect(INDEXABLE_ROUTES.filter((r) => noindex.has(r.path))).toEqual([])
  })
})

describe('localizedUrl', () => {
  it('keeps Turkish unprefixed and puts English under /en', () => {
    expect(localizedUrl('/', 'tr')).toBe(`${SITE_URL}/`)
    expect(localizedUrl('/', 'en')).toBe(`${SITE_URL}/en`)
    expect(localizedUrl('/crown-vote', 'tr')).toBe(`${SITE_URL}/crown-vote`)
    expect(localizedUrl('/crown-vote', 'en')).toBe(`${SITE_URL}/en/crown-vote`)
  })

  it('drops query strings, hashes and trailing slashes', () => {
    expect(normalizePath('/search?q=auris#top')).toBe('/search')
    expect(normalizePath('/terms/')).toBe('/terms')
  })
})

describe('sitemap', () => {
  const xml = buildSitemap()

  it('contains every indexable route in both languages', () => {
    for (const route of INDEXABLE_ROUTES) {
      expect(xml).toContain(`<loc>${localizedUrl(route.path, 'tr')}</loc>`)
      expect(xml).toContain(`<loc>${localizedUrl(route.path, 'en')}</loc>`)
    }
    expect(xml.match(/<url>/g)).toHaveLength(INDEXABLE_ROUTES.length * 2)
  })

  it('declares reciprocal hreflang alternates and x-default', () => {
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
    expect(xml).toContain(`hreflang="en-US" href="${SITE_URL}/en/ai-music-detection"`)
    expect(xml).toContain(`hreflang="x-default" href="${SITE_URL}/ai-music-detection"`)
  })

  it('leaves noindexed pages out', () => {
    for (const route of NOINDEX_ROUTES) {
      expect(xml).not.toContain(`${SITE_URL}${route}<`)
    }
  })

  it('serves clean XML without deprecated browser XSLT stylesheet references', () => {
    expect(xml).not.toContain('xml-stylesheet')
    expect(xml).not.toContain('sitemap.xsl')
  })
})

describe('edge request policy', () => {
  it('redirects plain HTTP requests on the production host to HTTPS with 301', () => {
    expect(evaluateRequestPolicy({ url: 'http://hasan-arthur-altuntas.xyz/crown-commend' })).toEqual({
      kind: 'redirect',
      status: 301,
      location: `${SITE_URL}/crown-commend`,
    })
  })

  it('prefers cf-visitor and x-forwarded-proto when workers terminate behind Cloudflare', () => {
    expect(evaluateRequestPolicy({
      url: 'https://hasan-arthur-altuntas.xyz/privacy',
      cfVisitor: '{"scheme":"http"}',
    })).toEqual({
      kind: 'redirect',
      status: 301,
      location: `${SITE_URL}/privacy`,
    })

    expect(evaluateRequestPolicy({
      url: 'http://hasan-arthur-altuntas.xyz/',
      cfVisitor: '{"scheme":"https"}',
    })).toEqual({ kind: 'next' })
  })

  it('redirects www host to apex HTTPS and ignores localhost', () => {
    expect(evaluateRequestPolicy({
      url: 'https://www.hasan-arthur-altuntas.xyz/en/terms?ref=x',
    })).toEqual({
      kind: 'redirect',
      status: 301,
      location: `${SITE_URL}/en/terms?ref=x`,
    })

    expect(evaluateRequestPolicy({ url: 'http://localhost:3000/crown-commend' })).toEqual({
      kind: 'next',
    })
  })

  it('returns 410 Gone for literal SearchAction placeholder URLs while keeping real searches', () => {
    expect(evaluateRequestPolicy({
      url: 'https://hasan-arthur-altuntas.xyz/search?q={search_term_string}',
    })).toEqual({ kind: 'gone', status: 410 })

    expect(evaluateRequestPolicy({
      url: 'https://hasan-arthur-altuntas.xyz/en/search?q=%7Bsearch_term_string%7D',
    })).toEqual({ kind: 'gone', status: 410 })

    expect(evaluateRequestPolicy({
      url: 'https://hasan-arthur-altuntas.xyz/search?q=auris',
    })).toEqual({ kind: 'next' })
  })
})

describe('llms.txt', () => {
  const text = buildLlmsTxt()

  it('links the English page of every project', () => {
    for (const { href } of internalProjects()) {expect(text).toContain(`](${localizedUrl(href, 'en')})`)}
    expect(text).toMatch(/^# CrownCode\n\n> /)
  })

  it('gives install commands that come from GitHub', () => {
    expect(text).toContain('/plugin install apei --marketplace Rtur2003/Claude-Code-Promts-Skills')
    expect(text).toContain('https://github.com/Rtur2003/FL-MCP/archive/main.zip')
    expect(text).not.toMatch(/(pip install|uv tool install|uvx) fl-mcp/)
  })
})

describe('robots.txt', () => {
  const robots = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'robots.txt'), 'utf8')

  it('lets crawlers fetch the JS/CSS they need to render pages', () => {
    expect(robots).not.toMatch(/Disallow:\s*\/_next/)
  })

  it('points at the sitemap', () => {
    expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
  })
})

// React 19 hoists <title>, <meta> and <link> into document.head.
const head = () => document.head

describe('MainLayout metadata', () => {
  it('uses a self-referencing canonical per route and language', async () => {
    setRoute('/crown-dreams', 'en')
    await renderLayout()
    expect(head().querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_URL}/en/crown-dreams`)
    const alternates = Array.from(head().querySelectorAll('link[rel="alternate"]')).map((l) => [
      l.getAttribute('hreflang'),
      l.getAttribute('href'),
    ])
    expect(alternates).toEqual([
      ['tr-TR', `${SITE_URL}/crown-dreams`],
      ['en-US', `${SITE_URL}/en/crown-dreams`],
      ['x-default', `${SITE_URL}/crown-dreams`],
    ])
    expect(head().querySelector('meta[property="og:locale"]')?.getAttribute('content')).toBe('en_US')
  })

  it('adds the brand to the title once', async () => {
    setRoute('/crown-dreams', 'tr')
    await renderLayout()
    expect(document.title || document.querySelector('title')?.textContent).toBe('Crown Dreams - Journal | CrownCode')
  })

  it('omits canonical and hreflang on noindex pages', async () => {
    setRoute('/search', 'tr')
    await renderLayout({ noIndex: true })
    expect(head().querySelector('link[rel="canonical"]')).toBeNull()
    expect(head().querySelector('link[rel="alternate"]')).toBeNull()
    expect(head().querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow')
  })

  it('emits valid JSON-LD with breadcrumb and application nodes', async () => {
    setRoute('/crown-dreams', 'tr')
    const { container } = await renderLayout()
    const script = container.querySelector('script[type="application/ld+json"]')
    const data = JSON.parse(script?.innerHTML ?? '{}')
    const types = data['@graph'].map((node: { '@type': string }) => node['@type'])
    expect(types).toEqual(expect.arrayContaining(['WebPage', 'WebApplication', 'Person']))
    const page = data['@graph'].find((node: { '@type': string }) => node['@type'] === 'WebPage')
    expect(page.breadcrumb.itemListElement[1]).toMatchObject({ name: 'Crown Dreams', item: `${SITE_URL}/crown-dreams` })
  })

  it.each([
    ['/fl-mcp', 'fl-mcp', '0.7.0'],
    ['/prompt-library', 'prompt-library', '3.0.0'],
  ])('describes the released software on %s', async (route, slug, version) => {
    const pages = { '/fl-mcp': 'flMcpPage', '/prompt-library': 'apeiPage' } as const
    for (const [language, locale] of [['tr', tr], ['en', en]] as const) {
      const { title, description } = locale[pages[route as keyof typeof pages]].meta
      expect(`${title} | CrownCode`.length).toBeLessThanOrEqual(60)
      expect(description.length).toBeGreaterThanOrEqual(120)
      expect(description.length).toBeLessThanOrEqual(160)
      expect(fs.existsSync(path.join(__dirname, '..', '..', 'public', 'og', `${slug}${language === 'en' ? '-en' : ''}.jpg`))).toBe(true)
    }
    setRoute(route, 'en')
    const { container } = await renderLayout({ title: en[pages[route as keyof typeof pages]].meta.title })
    const graph = JSON.parse(container.querySelector('script[type="application/ld+json"]')?.innerHTML ?? '{}')['@graph'] as Record<string, unknown>[]
    const node = (type: string) => graph.find(item => item['@type'] === type)
    expect(node('SoftwareApplication')).toMatchObject({
      softwareVersion: version,
      isAccessibleForFree: true,
      operatingSystem: 'Windows, macOS, Linux',
      license: expect.stringContaining('LICENSE'),
      downloadUrl: expect.stringContaining('https://github.com/Rtur2003/'),
    })
    expect(node('WebPage')).toMatchObject({ dateModified: expect.stringMatching(/^2026-\d{2}-\d{2}$/) })
  })

  it('renders a skip link to the main landmark', async () => {
    setRoute('/terms', 'tr')
    const { container } = await renderLayout()
    expect(container.querySelector('a.skip-link')?.getAttribute('href')).toBe('#main-content')
    expect(container.querySelector('main#main-content')).not.toBeNull()
  })
})
