/**
 * What the showcase console plays with: a four-channel pattern, and requests
 * that turn into the same tool calls FL-MCP would make. Edits are staged first
 * (draft), then applied or dropped, and an applied batch can be rolled back.
 * The call strings are generated from the patterns, so they always agree with the pads.
 */

export const ROWS = ['kick', 'clap', 'hat', 'bass'] as const
export type Row = (typeof ROWS)[number]
export const STEPS = 16

export const REQUEST_IDS = ['trap', 'hicaz', 'house', 'duck', 'hats'] as const
export type RequestId = (typeof REQUEST_IDS)[number]

export interface Pattern {
  tempo: number
  steps: Record<Row, boolean[]>
  /** MIDI note the bass row plays on each step. */
  notes: number[]
  /** Fader positions, 0 to 1: kick, clap, hat, bass, master. */
  levels: [number, number, number, number, number]
  /** The kick ducks the bass. */
  duck: boolean
}

export interface Session {
  live: Pattern
  staged: { id: RequestId; pattern: Pattern; calls: string[] } | null
  /** States before each applied batch, newest last. */
  checkpoints: Pattern[]
  /** What happened last, for the display and the status line. */
  last: { kind: 'staged' | 'applied' | 'discarded' | 'rolledBack' | 'byHand' | 'idle'; calls: string[] }
}

const line = (grid: string): boolean[] => [...grid.replace(/\|/g, '')].map(c => c !== '.')
const melody = (pairs: Record<number, number>): number[] => {
  let current = Object.values(pairs)[0]
  return Array.from({ length: STEPS }, (_, step) => (current = pairs[step] ?? current))
}

const GROOVES: Record<'house' | 'trap' | 'hicaz', Pick<Pattern, 'tempo' | 'steps' | 'notes'>> = {
  house: {
    tempo: 126,
    steps: { kick: line('z...|z...|z...|z...'), clap: line('....|z...|....|z...'), hat: line('..z.|..z.|..z.|..zz'), bass: line('..z.|.zz.|..z.|.z.z') },
    notes: melody({ 2: 45, 5: 45, 6: 48, 10: 45, 13: 43, 15: 40 }),
  },
  trap: {
    tempo: 142,
    steps: { kick: line('z..z|....|..z.|....'), clap: line('....|....|z...|....'), hat: line('z.z.|z.zz|z.z.|zzzz'), bass: line('z..z|...z|..z.|.z..') },
    notes: melody({ 0: 49, 3: 49, 7: 52, 10: 44, 13: 47 }),
  },
  hicaz: {
    tempo: 138,
    steps: { kick: line('z..z|..z.|..z.|....'), clap: line('....|....|z..z|..z.'), hat: line('z.zz|z.z.|zzz.|zz.z'), bass: line('z.zz|.z..|z.z.|zz..') },
    notes: melody({ 0: 62, 2: 63, 3: 66, 5: 67, 8: 69, 10: 67, 12: 66, 13: 63 }),
  },
}

export const INITIAL_PATTERN: Pattern = { ...GROOVES.house, levels: [0.8, 0.7, 0.66, 0.74, 0.8], duck: false }

const grid = (steps: boolean[]) => steps.map(on => (on ? 'z' : '.')).join('')
const beats = (step: number) => String(step / 4)

function notesCall(pattern: Pick<Pattern, 'steps' | 'notes'>): string {
  const notes = pattern.steps.bass.flatMap((on, step) => (on ? [`[${pattern.notes[step]},${beats(step)},0.25]`] : []))
  return `fl_notes channel=3 replace=true notes=[${notes.join(',')}]`
}

function groove(from: Pattern, id: 'house' | 'trap' | 'hicaz'): { pattern: Pattern; calls: string[] } {
  const next = GROOVES[id]
  return {
    pattern: { ...from, ...next },
    calls: [
      `fl_transport action=tempo value=${next.tempo}`,
      ...(['kick', 'clap', 'hat'] as const).map((row, channel) => `fl_steps channel=${channel} grid="${grid(next.steps[row])}"`),
      notesCall(next),
    ],
  }
}

/** The edit a request stands for, and the calls that make it. */
export function plan(from: Pattern, id: RequestId): { pattern: Pattern; calls: string[] } {
  if (id === 'duck') {return { pattern: { ...from, duck: true }, calls: ['fl_mix action=sidechain targets="1->4" apply=true'] }}
  if (id === 'hats') {
    const levels: Pattern['levels'] = [...from.levels]
    levels[2] = 0.42
    return { pattern: { ...from, levels }, calls: ['fl_set kind=mixer index=3 volume=0.42'] }
  }
  return groove(from, id)
}

export type Action =
  | { type: 'ask'; id: RequestId }
  | { type: 'apply' }
  | { type: 'discard' }
  | { type: 'rollback' }
  | { type: 'toggle'; row: Row; step: number }
  | { type: 'tempo'; value: number }
  | { type: 'level'; strip: number; value: number }

export const TEMPO_RANGE = [60, 180] as const
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** An edit by hand goes into the project at once. A waiting draft is planned again on top of it: applying replaces only what its calls set. */
function byHand(session: Session, live: Pattern): Session {
  const { staged } = session
  return { ...session, live, staged: staged && { id: staged.id, ...plan(live, staged.id) }, last: { kind: 'byHand', calls: ['fl_status'] } }
}

export function reduce(session: Session, action: Action): Session {
  const { live, staged, checkpoints } = session
  switch (action.type) {
    case 'ask': {
      const next = plan(live, action.id)
      return { ...session, staged: { id: action.id, ...next }, last: { kind: 'staged', calls: ['fl_transport action=draft value=1', ...next.calls] } }
    }
    case 'apply':
      if (!staged) {return session}
      return { live: staged.pattern, staged: null, checkpoints: [...checkpoints, live], last: { kind: 'applied', calls: ['fl_transport action=apply'] } }
    case 'discard':
      if (!staged) {return session}
      return { ...session, staged: null, last: { kind: 'discarded', calls: ['fl_transport action=discard'] } }
    case 'rollback': {
      const before = checkpoints.at(-1)
      if (!before) {return session}
      return { live: before, staged: null, checkpoints: checkpoints.slice(0, -1), last: { kind: 'rolledBack', calls: ['fl_transport action=rollback'] } }
    }
    case 'toggle': {
      const steps = { ...live.steps, [action.row]: live.steps[action.row].map((on, i) => (i === action.step ? !on : on)) }
      return byHand(session, { ...live, steps })
    }
    case 'tempo':
      return byHand(session, { ...live, tempo: Math.round(clamp(action.value, ...TEMPO_RANGE)) })
    case 'level': {
      const levels: Pattern['levels'] = [...live.levels]
      levels[action.strip] = clamp(action.value, 0, 1)
      return byHand(session, { ...live, levels })
    }
  }
}

/** The page opens with an edit already waiting, so the first picture shows what a draft is. */
export const INITIAL_SESSION: Session = reduce({ live: INITIAL_PATTERN, staged: null, checkpoints: [], last: { kind: 'idle', calls: [] } }, { type: 'ask', id: 'trap' })
