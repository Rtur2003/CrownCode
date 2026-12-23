/** Play and stop, with a sound device that wakes up only when the test says so. */

import { Groove } from '@/components/FlMcp/groove'
import { INITIAL_PATTERN } from '@/components/FlMcp/session'

const param = () => ({ value: 0, setValueAtTime: jest.fn(), setTargetAtTime: jest.fn(), linearRampToValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() })
const node = () => {
  const made: Record<string, unknown> = { start: jest.fn(), stop: jest.fn() }
  for (const name of ['gain', 'frequency', 'detune', 'Q', 'threshold', 'ratio']) {made[name] = param()}
  made.connect = (next: unknown) => next
  return made
}

class Device {
  static wake: () => void = () => undefined
  state = 'suspended'
  currentTime = 0
  sampleRate = 100
  destination = node()
  createGain = node
  createOscillator = node
  createBiquadFilter = node
  createBufferSource = node
  createAnalyser = node
  createDynamicsCompressor = node
  createBuffer = () => ({ getChannelData: () => new Float32Array(4) })
  close = jest.fn()
  resume = () => new Promise<void>(resolve => {
    Device.wake = () => {
      this.state = 'running'
      resolve()
    }
  })
}

describe('the loop', () => {
  let groove: Groove
  beforeEach(() => {
    jest.useFakeTimers()
    Object.assign(window, { AudioContext: Device })
    groove = new Groove(INITIAL_PATTERN)
  })
  afterEach(() => {
    groove.dispose()
    jest.useRealTimers()
  })

  it('plays once the sound device is awake, and stops', async () => {
    const started = groove.start()
    expect(groove.playing).toBe(false)
    Device.wake()
    await started
    expect(groove.playing).toBe(true)
    groove.stop()
    expect(groove.playing).toBe(false)
    expect(groove.step()).toBe(-1)
  })

  it('stays silent when it is stopped before the device is awake', async () => {
    const started = groove.start()
    groove.stop()
    Device.wake()
    await started
    expect(groove.playing).toBe(false)
  })
})
