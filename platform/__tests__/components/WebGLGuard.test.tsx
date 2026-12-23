import { render, screen } from '@testing-library/react'
import { WebGLGuard } from '@/components/UI/WebGLGuard'

const Broken = (): never => { throw new Error('no model') }

describe('WebGLGuard', () => {
  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ({})) as unknown as HTMLCanvasElement['getContext']
  })

  it('tells the page when a scene fails, and shows the fallback', () => {
    const quiet = [jest.spyOn(console, 'error'), jest.spyOn(console, 'warn')].map(spy => spy.mockImplementation(() => undefined))
    const onFail = jest.fn()
    render(<WebGLGuard fallback={<p>still</p>} onFail={onFail}><Broken /></WebGLGuard>)
    expect(screen.getByText('still')).toBeInTheDocument()
    expect(onFail).toHaveBeenCalledTimes(1)
    quiet.forEach(spy => spy.mockRestore())
  })
})
