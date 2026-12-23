import { act, renderHook } from '@testing-library/react'
import { useScene } from '@/components/Scene3D/useScene'

jest.mock('@/components/UI/WebGLGuard', () => ({ hasWebGL: () => true }))
jest.mock('@/components/Scene3D/useLateMount', () => ({ useLateMount: () => true }))

const pass = (seconds: number) => act(() => { jest.advanceTimersByTime(seconds * 1000) })

describe('useScene', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('settles for the still picture when the scene never draws', () => {
    const { result } = renderHook(() => useScene(true))
    pass(29)
    expect(result.current).toMatchObject({ mounted: true, flat: false })
    pass(1)
    expect(result.current).toMatchObject({ mounted: false, flat: true })
  })

  it('does not count time while the stage is off screen', () => {
    const { result, rerender } = renderHook(({ active }) => useScene(active), { initialProps: { active: false } })
    pass(120)
    expect(result.current.flat).toBe(false)
    rerender({ active: true })
    pass(30)
    expect(result.current.flat).toBe(true)
  })

  it('stays with a scene that has drawn', () => {
    const { result } = renderHook(() => useScene(true))
    act(() => result.current.onReady())
    pass(120)
    expect(result.current).toMatchObject({ mounted: true, ready: true, flat: false })
  })

  it('goes back to the still picture when a running scene fails', () => {
    const { result } = renderHook(() => useScene(true))
    act(() => result.current.onReady())
    act(() => result.current.onFail())
    expect(result.current).toMatchObject({ mounted: false, ready: false, flat: true })
  })
})
