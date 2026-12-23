import React from 'react'
import { render, screen, act, waitFor } from '@testing-library/react'
import { LanguageProvider } from '@/context/LanguageContext'
import { ToastProvider } from '@/context/ToastContext'

// Mock IntersectionObserver (used by next/link prefetching)
beforeAll(() => {
  const mockIntersectionObserver = jest.fn()
  mockIntersectionObserver.mockReturnValue({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
  })
  window.IntersectionObserver = mockIntersectionObserver as unknown as typeof IntersectionObserver
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as typeof ResizeObserver
})

// Mock next/router (pages router)
jest.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/',
    query: {},
    asPath: '/',
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    events: { on: jest.fn(), off: jest.fn(), emit: jest.fn() },
  }),
}))

// Mock next/navigation (safety net – no longer actively imported)
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

// Mock next/head
jest.mock('next/head', () => {
  return function Head({ children }: { children: React.ReactNode }) {
    return <>{children}</>
  }
})

// Non-DOM prop list to filter out from framer-motion
const MOTION_PROPS = new Set([
  'initial', 'animate', 'exit', 'transition', 'whileHover', 'whileTap',
  'whileInView', 'viewport', 'variants', 'layout', 'layoutId', 'onAnimationComplete',
  'whileFocus', 'whileDrag', 'drag', 'dragConstraints', 'dragElastic',
])

function filterProps(props: Record<string, unknown>) {
  const filtered: Record<string, unknown> = {}
  for (const key of Object.keys(props)) {
    if (!MOTION_PROPS.has(key)) {
      filtered[key] = props[key]
    }
  }
  return filtered
}

// Create a proxy-based motion mock that works for any HTML element
const motionHandler: ProxyHandler<object> = {
  get(_target, prop: string) {
    return function MotionComponent({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) {
      return React.createElement(prop, filterProps(props), children)
    }
  },
}

// Minimal motion-value stand-in for hooks like TiltCell's mouse-follow tilt
// (useMotionValue/useSpring/useTransform) — smoke tests only need these to
// not crash, not to actually animate.
function mockMotionValue(initial: unknown) {
  let value = initial
  return {
    get: () => value,
    set: (v: unknown) => { value = v },
    on: () => () => {},
  }
}

jest.mock('motion/react', () => ({
  motion: new Proxy({}, motionHandler),
  m: new Proxy({}, motionHandler),
  LazyMotion: ({ children }: React.PropsWithChildren) => <>{children}</>,
  AnimatePresence: ({ children }: React.PropsWithChildren) => <>{children}</>,
  useAnimation: () => ({ start: jest.fn() }),
  useInView: () => true,
  useReducedMotion: () => false,
  useScroll: () => ({ scrollYProgress: mockMotionValue(0) }),
  useMotionValueEvent: () => {},
  useMotionValue: (initial: unknown) => mockMotionValue(initial),
  useSpring: (source: unknown) => mockMotionValue(source),
  useTransform: (_source: unknown, _input: unknown, output: unknown[]) =>
    mockMotionValue(Array.isArray(output) ? output[0] : output),
}))

jest.mock('@formkit/auto-animate/react', () => ({
  useAutoAnimate: () => [() => {}, () => {}],
}))

function renderWithProviders(ui: React.ReactElement) {
  return render(<LanguageProvider><ToastProvider>{ui}</ToastProvider></LanguageProvider>)
}

describe('Page Smoke Tests', () => {
  describe('Home Page (/)', () => {
    it('renders without crashing', async () => {
      const HomePage = (await import('@/pages/index')).default
      const { container } = renderWithProviders(<HomePage />)
      expect(container).toBeTruthy()
    })

    it('renders the CrownCode title', async () => {
      const HomePage = (await import('@/pages/index')).default
      renderWithProviders(<HomePage />)
      expect(screen.getAllByText('CrownCode').length).toBeGreaterThan(0)
    })
  })

  describe('Crown Commend Page (/crown-commend)', () => {
    it('renders without crashing', async () => {
      const CrownCommendPage = (await import('@/pages/crown-commend/index')).default
      const { container } = renderWithProviders(<CrownCommendPage />)
      expect(container).toBeTruthy()
    })

    it('renders the Crown Commend title', async () => {
      const CrownCommendPage = (await import('@/pages/crown-commend/index')).default
      renderWithProviders(<CrownCommendPage />)
      expect(screen.getByRole('heading', { level: 1, name: 'Crown Commend' })).toBeInTheDocument()
    })
  })

  describe('Search Page (/search)', () => {
    it('renders without crashing', async () => {
      const SearchPage = (await import('@/pages/search')).default
      const { container } = renderWithProviders(<SearchPage />)
      expect(container).toBeTruthy()
    })

    it('renders the search input', async () => {
      const SearchPage = (await import('@/pages/search')).default
      renderWithProviders(<SearchPage />)
      const searchInput = screen.getByRole('searchbox')
      expect(searchInput).toBeInTheDocument()
    })
  })

  describe('Creator Studio Page (/creator-studio)', () => {
    it('renders without crashing', async () => {
      const CreatorStudioPage = (await import('@/pages/creator-studio/index')).default
      const { container } = renderWithProviders(<CreatorStudioPage />)
      expect(container).toBeTruthy()
    })

    it('renders the Creator Studio title', async () => {
      const CreatorStudioPage = (await import('@/pages/creator-studio/index')).default
      renderWithProviders(<CreatorStudioPage />)
      // Title is "Creator Studio" in both EN and TR locales
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    })
  })

  describe('Analysis History Page (/analysis-history)', () => {
    it('renders without crashing', async () => {
      const AnalysisHistoryPage = (await import('@/pages/analysis-history/index')).default
      const { container } = renderWithProviders(<AnalysisHistoryPage />)
      expect(container).toBeTruthy()
    })

    it('renders the Analysis History title', async () => {
      const AnalysisHistoryPage = (await import('@/pages/analysis-history/index')).default
      renderWithProviders(<AnalysisHistoryPage />)
      // TR: "Analiz Geçmişi", EN: "Analysis History"
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    })

    it('renders long input text without layout break', async () => {
      const longInput = 'https://www.youtube.com/watch?v=' + 'a'.repeat(300)
      const entry = { id: 'test-long-input', input: longInput, result: { score: 0.9 }, timestamp: Date.now() }
      localStorage.setItem('crowncode:last-analysis', JSON.stringify([entry]))

      const AnalysisHistoryPage = (await import('@/pages/analysis-history/index')).default
      renderWithProviders(<AnalysisHistoryPage />)

      const inputText = await screen.findByText(longInput)
      expect(inputText).toBeInTheDocument()
    })
  })

  describe('System Status Page (/system-status)', () => {
    beforeEach(() => {
      global.fetch = jest.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve({}) } as Response)
      )
    })

    afterEach(() => {
      jest.restoreAllMocks()
    })

    it('renders without crashing', async () => {
      const SystemStatusPage = (await import('@/pages/system-status/index')).default
      let container: HTMLElement
      await act(async () => {
        const result = renderWithProviders(<SystemStatusPage />)
        container = result.container
      })
      expect(container!).toBeTruthy()
    })

    it('renders the System Status heading', async () => {
      const SystemStatusPage = (await import('@/pages/system-status/index')).default
      await act(async () => {
        renderWithProviders(<SystemStatusPage />)
      })
      // TR: "Sistem Durumu", EN: "System Status"
      await waitFor(() => {
        expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
      })
    })

    it('shows last-checked timestamp after health check completes', async () => {
      const SystemStatusPage = (await import('@/pages/system-status/index')).default
      await act(async () => {
        renderWithProviders(<SystemStatusPage />)
      })
      // TR default: "Son kontrol"
      await waitFor(() => {
        expect(screen.getByText(/Son kontrol/)).toBeInTheDocument()
      })
    })

    it('probes the backend health endpoint as one of its services', async () => {
      const fetchMock = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) } as Response))
      global.fetch = fetchMock
      const SystemStatusPage = (await import('@/pages/system-status/index')).default
      await act(async () => {
        renderWithProviders(<SystemStatusPage />)
      })
      await waitFor(() => {
        const urls = fetchMock.mock.calls.map(call => String((call as unknown[])[0]))
        expect(urls.some(url => url.endsWith('/api/health') && url.startsWith('https://'))).toBe(true)
      })
    })

    it('shows degraded state when some services fail', async () => {
      let callCount = 0
      global.fetch = jest.fn(() => {
        callCount++
        // First call succeeds, second fails
        if (callCount <= 1) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({}) } as Response)
        }
        return Promise.reject(new Error('timeout'))
      })

      const SystemStatusPage = (await import('@/pages/system-status/index')).default
      await act(async () => {
        renderWithProviders(<SystemStatusPage />)
      })
      // TR: "Kısmi bozulma tespit edildi"
      await waitFor(() => {
        expect(screen.getByText(/Kısmi bozulma/)).toBeInTheDocument()
      })
    })
  })

  describe('FL-MCP Showcase Page (/fl-mcp)', () => {
    it('drafts, applies and rolls back an edit without the 3D scene', async () => {
      const { fireEvent } = await import('@testing-library/react')
      const FlMcpPage = (await import('@/pages/fl-mcp/index')).default
      renderWithProviders(<FlMcpPage />)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('FL-MCP')

      const apply = screen.getByRole('button', { name: 'Uygula' })
      const rollback = screen.getByRole('button', { name: 'Geri al' })
      // The page opens with a draft that waits for a decision.
      expect(apply).toHaveAttribute('aria-disabled', 'false')
      expect(rollback).toHaveAttribute('aria-disabled', 'true')

      fireEvent.click(apply)
      expect(apply).toHaveAttribute('aria-disabled', 'true')
      expect(rollback).toHaveAttribute('aria-disabled', 'false')
      fireEvent.click(rollback)
      expect(rollback).toHaveAttribute('aria-disabled', 'true')

      const request = screen.getByRole('button', { name: /142 BPM/ })
      fireEvent.click(request)
      expect(request).toHaveAttribute('aria-pressed', 'true')
      expect(apply).toHaveAttribute('aria-disabled', 'false')
    })

    it('names the current release and never the PyPI package', async () => {
      const { VERSION } = await import('@/data/fl-mcp-release')
      const FlMcpPage = (await import('@/pages/fl-mcp/index')).default
      const { container } = renderWithProviders(<FlMcpPage />)
      expect(screen.getAllByText(VERSION).length).toBeGreaterThan(0)
      expect(container.textContent).not.toMatch(/pip install fl-mcp|uvx fl-mcp/)
    })
  })

  describe('APEI Page (/prompt-library)', () => {
    it('shows what the script says about the chosen edits without the 3D scene', async () => {
      const { fireEvent } = await import('@testing-library/react')
      const ApeiPage = (await import('@/pages/prompt-library/index')).default
      renderWithProviders(<ApeiPage />)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('APEI')

      const [first, ...rest] = screen.getAllByRole('switch')
      expect(rest).toHaveLength(5)
      const output = screen.getAllByRole('group').find(node => node.tagName === 'PRE')
      expect(first).toHaveAttribute('aria-checked', 'true')
      expect(output).toHaveTextContent(/HIGH .*ci\.yml:8/)

      fireEvent.click(first)
      expect(first).toHaveAttribute('aria-checked', 'false')
      await waitFor(() => expect(output).not.toHaveTextContent(/HIGH|MEDIUM/))
    })

    it('finds a prompt for a task and writes the command for it', async () => {
      const { fireEvent } = await import('@testing-library/react')
      const { VERSION } = await import('@/data/apei-release')
      const ApeiPage = (await import('@/pages/prompt-library/index')).default
      const { container } = renderWithProviders(<ApeiPage />)
      expect(container.textContent).toContain(VERSION)

      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'yavaş sorgu' } })
      expect(screen.getByRole('link', { name: 'Database Optimization' })).toBeVisible()
      expect(container.textContent).toContain('/apei:find-prompt yavaş sorgu')
    })
  })

  describe('FL-MCP Dashboard Page (/dashboard/fl-mcp)', () => {
    it('renders without crashing', async () => {
      const FlMcpDashboardPage = (await import('@/pages/dashboard/fl-mcp/index')).default
      const { container } = renderWithProviders(<FlMcpDashboardPage />)
      expect(container).toBeTruthy()
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    })
  })
})
