/** The console's pattern as a Standard MIDI File, ready to drop into FL Studio. */
import { STEPS, type Pattern } from './session'

const TICKS_PER_BEAT = 96
const TICKS_PER_STEP = TICKS_PER_BEAT / 4
const GATE = TICKS_PER_STEP - 2
const DRUMS = { kick: 36, clap: 39, hat: 42 } as const

const text = (value: string) => [...value].map(c => c.charCodeAt(0) & 0x7f)
const u32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]

/** MIDI's variable-length delta time. */
function delta(value: number): number[] {
  const bytes = [value & 0x7f]
  for (let rest = value >> 7; rest > 0; rest >>= 7) {bytes.unshift((rest & 0x7f) | 0x80)}
  return bytes
}

interface Note { at: number; note: number; channel: number }

function track(name: string, notes: Note[], head: number[] = []): number[] {
  const events = notes.flatMap(({ at, note, channel }) => [
    { at, data: [0x90 | channel, note, 100] },
    { at: at + GATE, data: [0x80 | channel, note, 0] },
  ]).sort((a, b) => a.at - b.at)
  const body = [0, 0xff, 0x03, name.length, ...text(name), ...head]
  let now = 0
  for (const event of events) {
    body.push(...delta(event.at - now), ...event.data)
    now = event.at
  }
  body.push(...delta(Math.max(0, bars(notes) * STEPS * TICKS_PER_STEP - now)), 0xff, 0x2f, 0)
  return [...text('MTrk'), ...u32(body.length), ...body]
}

const bars = (notes: Note[]) => Math.max(1, Math.ceil(notes.reduce((last, note) => Math.max(last, note.at + GATE), 0) / (STEPS * TICKS_PER_STEP)))

export function toMidi(pattern: Pattern, repeats = 4): Uint8Array<ArrayBuffer> {
  const spread = (steps: boolean[], channel: number, note: (step: number) => number): Note[] =>
    Array.from({ length: repeats }, (_, bar) => bar).flatMap(bar =>
      steps.flatMap((on, step) => (on ? [{ at: (bar * STEPS + step) * TICKS_PER_STEP, note: note(step), channel }] : [])))
  const tempo = Math.round(60_000_000 / pattern.tempo)
  const tracks = [
    track('Tempo', [], [0, 0xff, 0x51, 3, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255]),
    ...(['kick', 'clap', 'hat'] as const).map(row => track(row, spread(pattern.steps[row], 9, () => DRUMS[row]))),
    track('bass', spread(pattern.steps.bass, 0, step => pattern.notes[step])),
  ]
  return new Uint8Array([...text('MThd'), ...u32(6), 0, 1, 0, tracks.length, 0, TICKS_PER_BEAT, ...tracks.flat()])
}
