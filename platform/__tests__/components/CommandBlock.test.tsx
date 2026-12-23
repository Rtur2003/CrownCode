import { fireEvent, render, screen } from '@testing-library/react'
import { CommandBlock } from '@/components/UI/CommandBlock'
import { ToastContainer } from '@/components/UI/Toast/ToastContainer'
import { LanguageProvider } from '@/context/LanguageContext'
import { ToastProvider } from '@/context/ToastContext'

jest.mock('next/router', () => ({ useRouter: () => ({ locale: 'tr', asPath: '/', pathname: '/', push: jest.fn(), events: { on: jest.fn(), off: jest.fn() } }) }))

const show = () => render(
  <LanguageProvider><ToastProvider><CommandBlock lines={['one', '  two']} label="Install" copy="Copy" copied="Copied" /><ToastContainer /></ToastProvider></LanguageProvider>,
)
const clipboard = (writeText: () => Promise<void>) => {
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
}

describe('a block of commands', () => {
  it('copies every line exactly as written', async () => {
    const write = jest.fn(() => Promise.resolve())
    clipboard(write)
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Copy: Install' }))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
    expect(write).toHaveBeenCalledWith('one\n  two')
  })

  it('says so when the browser refuses to copy', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    clipboard(() => Promise.reject(new Error('denied')))
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Copy: Install' }))
    expect(await screen.findByText(/Kopyalanamadı|Could not copy/)).toBeInTheDocument()
    expect(screen.queryByText('Copied')).toBeNull()
    log.mockRestore()
  })
})
