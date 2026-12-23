import type { ReactNode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LanguageProvider } from '@/context/LanguageContext'
import { ToastProvider } from '@/context/ToastContext'
import FlMcpDashboardPage from '@/pages/dashboard/fl-mcp'

jest.mock('next/router', () => ({ useRouter: () => ({ locale: 'en', asPath: '/dashboard/fl-mcp', pathname: '/dashboard/fl-mcp', push: jest.fn(), events: { on: jest.fn(), off: jest.fn() } }) }))
jest.mock('@/components/Layout/MainLayout', () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
jest.mock('@/config/supabase', () => {
  const session = { access_token: 'token', user: { email: 'someone@example.com' } }
  const client = { auth: {
    getSession: () => Promise.resolve({ data: { session } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
  } }
  return { SUPABASE_CONFIGURED: true, getSupabase: () => client }
})

const KEY = 'FLMCP-AAAAA-BBBBB-CCCCC-DDDDD'
const account = {
  email: 'someone@example.com', balance: 10, trial_used: true, devices: [], costs: {},
  license: { id: 'lic_1', plan: 'trial', status: 'active', period_end: null, seats_allowed: 2 },
}
const show = () => render(<LanguageProvider><ToastProvider><FlMcpDashboardPage /></ToastProvider></LanguageProvider>)

describe('the FL-MCP dashboard', () => {
  beforeEach(() => {
    localStorage.clear()
    global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(account) })) as unknown as typeof fetch
  })

  it('offers no copy of a key this browser does not have', async () => {
    show()
    expect(await screen.findByText(/This browser has no copy of the key/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy Key' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Rotate Key' })).toBeInTheDocument()
  })

  it('copies the key it has', async () => {
    localStorage.setItem('crowncode_flmcp_license', JSON.stringify({ license_id: 'lic_1', key: KEY }))
    const write = jest.fn(() => Promise.resolve())
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true })
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Copy Key' }))
    await waitFor(() => expect(write).toHaveBeenCalledWith(KEY))
    expect(screen.queryByText(/This browser has no copy of the key/)).toBeNull()
  })
})
