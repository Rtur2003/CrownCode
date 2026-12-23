/** Plays the console's pattern with Web Audio: synthesised drums and bass, no samples. */
import { ROWS, STEPS, type Pattern } from './session'

const LOOKAHEAD = 0.12
const TICK_MS = 25
const midi = (note: number) => 440 * 2 ** ((note - 69) / 12)

export class Groove {
  private context: AudioContext | null = null
  private strips: GainNode[] = []
  private meters: AnalyserNode[] = []
  private ducker: GainNode | null = null
  private noise: AudioBuffer | null = null
  private timer = 0
  /** Changes with every start and stop, so a start that is still waiting for the sound device knows it was called off. */
  private run = 0
  private nextAt = 0
  private nextStep = 0
  private queue: { step: number; at: number }[] = []
  private current = -1
  private readonly samples = new Float32Array(256)

  constructor(private pattern: Pattern) {}

  /** Edits are heard from the next step on. */
  follow(pattern: Pattern): void {
    this.pattern = pattern
  }

  get playing(): boolean {
    return this.timer !== 0
  }

  async start(): Promise<void> {
    if (this.playing) {return}
    const run = ++this.run
    const context = this.context ?? this.build()
    if (context.state !== 'running') {await context.resume()}
    if (run !== this.run) {return}
    this.nextStep = 0
    this.nextAt = context.currentTime + 0.06
    this.queue = []
    this.timer = window.setInterval(() => this.schedule(), TICK_MS)
    this.schedule()
  }

  stop(): void {
    this.run++
    window.clearInterval(this.timer)
    this.timer = 0
    this.queue = []
    this.current = -1
  }

  dispose(): void {
    this.stop()
    void this.context?.close()
    this.context = null
  }

  /** The step sounding now, or -1 when stopped. */
  step(): number {
    if (!this.playing || !this.context) {return -1}
    const now = this.context.currentTime
    while (this.queue.length > 0 && this.queue[0].at <= now) {this.current = this.queue.shift()?.step ?? -1}
    return this.current
  }

  /** Peak of a mixer strip's own signal over the last few milliseconds, 0 to 1. */
  peak(strip: number): number {
    const meter = this.meters[strip]
    if (!meter || !this.playing) {return 0}
    meter.getFloatTimeDomainData(this.samples)
    let peak = 0
    for (const value of this.samples) {peak = Math.max(peak, Math.abs(value))}
    return Math.min(1, peak)
  }

  private build(): AudioContext {
    const context = new AudioContext()
    this.context = context
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -8
    limiter.ratio.value = 12
    limiter.connect(context.destination)
    const master = context.createGain()
    master.connect(limiter)
    this.ducker = context.createGain()
    this.strips = ROWS.map(row => {
      const strip = context.createGain()
      if (row === 'bass' && this.ducker) {
        strip.connect(this.ducker)
        this.ducker.connect(master)
      } else {
        strip.connect(master)
      }
      return strip
    })
    this.strips.push(master)
    this.meters = this.strips.map((strip, index) => {
      const meter = context.createAnalyser()
      meter.fftSize = 256
      ;(ROWS[index] === 'bass' && this.ducker ? this.ducker : strip).connect(meter)
      return meter
    })
    const noise = context.createBuffer(1, context.sampleRate / 2, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) {data[i] = Math.random() * 2 - 1}
    this.noise = noise
    return context
  }

  private schedule(): void {
    const { context } = this
    if (!context) {return}
    const pattern = this.pattern
    pattern.levels.forEach((level, i) => this.strips[i].gain.setTargetAtTime((level / 0.8) ** 2, context.currentTime, 0.03))
    while (this.nextAt < context.currentTime + LOOKAHEAD) {
      const step = this.nextStep
      const at = this.nextAt
      if (pattern.steps.kick[step]) {this.kick(at, pattern.duck)}
      if (pattern.steps.clap[step]) {this.clap(at)}
      if (pattern.steps.hat[step]) {this.hat(at, step % 4 === 0 ? 0.5 : 0.8)}
      if (pattern.steps.bass[step]) {this.bass(at, midi(pattern.notes[step]))}
      this.queue.push({ step, at })
      this.nextStep = (step + 1) % STEPS
      this.nextAt += 60 / pattern.tempo / 4
    }
  }

  private envelope(strip: number, at: number, peak: number, length: number): GainNode {
    const context = this.context as AudioContext
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    gain.connect(this.strips[strip])
    return gain
  }

  private kick(at: number, duck: boolean): void {
    const context = this.context as AudioContext
    const osc = context.createOscillator()
    osc.frequency.setValueAtTime(165, at)
    osc.frequency.exponentialRampToValueAtTime(48, at + 0.09)
    osc.connect(this.envelope(0, at, 0.85, 0.32))
    osc.start(at)
    osc.stop(at + 0.34)
    if (duck && this.ducker) {
      const { gain } = this.ducker
      gain.setValueAtTime(0.12, at)
      gain.linearRampToValueAtTime(1, at + 0.22)
    }
  }

  private burst(strip: number, at: number, peak: number, length: number, type: BiquadFilterType, frequency: number, q: number): void {
    const context = this.context as AudioContext
    const source = context.createBufferSource()
    source.buffer = this.noise
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    source.connect(filter).connect(this.envelope(strip, at, peak, length))
    source.start(at, Math.random() * 0.2)
    source.stop(at + length)
  }

  private clap(at: number): void {
    for (const delay of [0, 0.011, 0.023]) {this.burst(1, at + delay, 0.5, delay === 0.023 ? 0.17 : 0.02, 'bandpass', 1500, 0.9)}
  }

  private hat(at: number, accent: number): void {
    this.burst(2, at, 0.3 * accent, 0.05, 'highpass', 8200, 0.7)
  }

  private bass(at: number, frequency: number): void {
    const context = this.context as AudioContext
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 6
    filter.frequency.setValueAtTime(frequency * 9, at)
    filter.frequency.exponentialRampToValueAtTime(frequency * 2.2, at + 0.2)
    filter.connect(this.envelope(3, at, 0.34, 0.26))
    for (const [type, detune] of [['sawtooth', -5], ['square', 5]] as const) {
      const osc = context.createOscillator()
      osc.type = type
      osc.frequency.value = frequency
      osc.detune.value = detune
      osc.connect(filter)
      osc.start(at)
      osc.stop(at + 0.28)
    }
  }
}
