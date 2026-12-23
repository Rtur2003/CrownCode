/**
 * The console on /fl-mcp shows tool calls. They have to be calls FL-MCP would
 * accept, so they are checked against the tool list the project publishes
 * (fixtures/fl-mcp-contract.json, the parameters of its data/contract.json).
 */

import contract from '../fixtures/fl-mcp-contract.json'
import en from '@/locales/en.json'
import tr from '@/locales/tr.json'
import { toMidi } from '@/components/FlMcp/midi'
import { INITIAL_PATTERN, INITIAL_SESSION, REQUEST_IDS, ROWS, STEPS, plan, reduce, type Action, type Session } from '@/components/FlMcp/session'

type Rule = { enum?: string[]; type?: string; minimum?: number; maximum?: number }
const TOOLS = contract.tools as unknown as Record<string, Record<string, Rule>>

function problems(call: string): string[] {
  const [tool = '', ...args] = call.match(/(?:[^\s"[]|"[^"]*"|\[.*\])+/g) ?? []
  const rules = TOOLS[tool]
  if (!rules) {return [`${tool} is not a tool`]}
  return args.flatMap(arg => {
    const at = arg.indexOf('=')
    const name = arg.slice(0, at)
    const value = arg.slice(at + 1).replace(/^"|"$/g, '')
    const rule = rules[name]
    if (!rule) {return [`${tool} has no parameter ${name}`]}
    if (rule.enum) {return rule.enum.includes(value) ? [] : [`${name}=${value} is not one of ${rule.enum.join(', ')}`]}
    if (rule.type === 'integer' || rule.type === 'number') {
      const number = Number(value)
      const whole = rule.type === 'number' || Number.isInteger(number)
      return Number.isFinite(number) && whole && number >= (rule.minimum ?? -Infinity) && number <= (rule.maximum ?? Infinity) ? [] : [`${name}=${value} is out of range`]
    }
    if (rule.type === 'boolean') {return /^(true|false)$/.test(value) ? [] : [`${name}=${value} is not a boolean`]}
    if (rule.type === 'array') {return Array.isArray(JSON.parse(value)) ? [] : [`${name} is not a list`]}
    return []
  })
}

const play = (actions: Action[], from: Session = INITIAL_SESSION) => actions.reduce(reduce, from)

describe('the calls on the console', () => {
  it.each(REQUEST_IDS)('are real FL-MCP calls for the request "%s"', id => {
    const { calls } = plan(INITIAL_PATTERN, id)
    expect(calls.length).toBeGreaterThan(0)
    expect(calls.flatMap(problems)).toEqual([])
  })

  it('are real for every other thing the console does', () => {
    const steps: Action[] = [
      { type: 'apply' }, { type: 'rollback' }, { type: 'ask', id: 'hats' }, { type: 'discard' },
      { type: 'toggle', row: 'kick', step: 1 }, { type: 'tempo', value: 90 }, { type: 'level', strip: 0, value: 0.5 },
    ]
    let session = INITIAL_SESSION
    for (const step of steps) {
      session = reduce(session, step)
      expect(session.last.calls.flatMap(problems)).toEqual([])
    }
  })

  it('catch a call FL-MCP would refuse', () => {
    expect(problems('fl_steps channel=0 pads="z..."')).toEqual(['fl_steps has no parameter pads'])
    expect(problems('fl_transport action=fly')).toHaveLength(1)
    expect(problems('fl_set kind=mixer index=1.5')).toHaveLength(1)
  })
})

describe('the draft', () => {
  it('leaves the project alone until it is applied', () => {
    const asked = play([{ type: 'ask', id: 'hicaz' }])
    expect(asked.live).toEqual(INITIAL_PATTERN)
    expect(asked.staged?.pattern.tempo).toBe(138)
    expect(reduce(asked, { type: 'apply' }).live.tempo).toBe(138)
  })

  it('comes off again with one rollback', () => {
    const back = play([{ type: 'ask', id: 'trap' }, { type: 'apply' }, { type: 'rollback' }])
    expect(back.live).toEqual(INITIAL_PATTERN)
    expect(back.checkpoints).toHaveLength(0)
  })

  it('keeps hand edits apart from the model\'s', () => {
    const session = play([{ type: 'discard' }, { type: 'toggle', row: 'hat', step: 0 }])
    expect(session.last.kind).toBe('byHand')
    expect(session.live.steps.hat[0]).toBe(!INITIAL_PATTERN.steps.hat[0])
  })

  it('replaces only what its calls set', () => {
    const { live } = play([{ type: 'ask', id: 'trap' }, { type: 'toggle', row: 'kick', step: 1 }, { type: 'level', strip: 4, value: 0.3 }, { type: 'apply' }])
    expect(live.steps).toEqual(plan(INITIAL_PATTERN, 'trap').pattern.steps)
    expect(live.levels[4]).toBe(0.3)
  })

  it('keeps an edit made by hand while the draft was waiting', () => {
    const turned = play([{ type: 'ask', id: 'hats' }, { type: 'toggle', row: 'kick', step: 1 }, { type: 'level', strip: 4, value: 0.3 }, { type: 'tempo', value: 90 }])
    expect(turned.staged?.id).toBe('hats')
    const { live } = reduce(turned, { type: 'apply' })
    expect(live.steps.kick[1]).toBe(!INITIAL_PATTERN.steps.kick[1])
    expect(live.levels).toEqual([INITIAL_PATTERN.levels[0], INITIAL_PATTERN.levels[1], 0.42, INITIAL_PATTERN.levels[3], 0.3])
    expect(live.tempo).toBe(90)
  })

  it('ignores apply and rollback when there is nothing to do', () => {
    const empty = play([{ type: 'discard' }])
    expect(reduce(empty, { type: 'apply' })).toBe(empty)
    expect(reduce(empty, { type: 'rollback' })).toBe(empty)
  })
})

describe('the tool list on the page', () => {
  it.each([['en', en], ['tr', tr]] as const)('names every tool once in %s', (_language, locale) => {
    const named = locale.flMcpPage.tools.groups.flatMap(group => group.tools.map(tool => tool.id))
    expect([...named].sort()).toEqual(Object.keys(TOOLS).sort())
  })
})

describe('the MIDI file', () => {
  const bytes = toMidi(INITIAL_PATTERN, 2)
  const view = new DataView(bytes.buffer)
  const word = (at: number) => String.fromCharCode(...bytes.slice(at, at + 4))

  function tracks() {
    const found: { notes: { at: number; status: number; note: number }[]; tempo?: number; length: number }[] = []
    let at = 14
    while (at < bytes.length) {
      expect(word(at)).toBe('MTrk')
      const end = at + 8 + view.getUint32(at + 4)
      let time = 0
      const track: (typeof found)[number] = { notes: [], length: 0 }
      for (let i = at + 8; i < end;) {
        let delta = 0
        do {delta = (delta << 7) | (bytes[i] & 0x7f)} while (bytes[i++] & 0x80)
        time += delta
        if (bytes[i] === 0xff) {
          if (bytes[i + 1] === 0x51) {track.tempo = (bytes[i + 3] << 16) | (bytes[i + 4] << 8) | bytes[i + 5]}
          i += 3 + bytes[i + 2]
        } else {
          track.notes.push({ at: time, status: bytes[i], note: bytes[i + 1] })
          i += 3
        }
      }
      track.length = time
      found.push(track)
      at = end
    }
    expect(at).toBe(bytes.length)
    return found
  }

  it('is a complete standard file with one track per row', () => {
    expect(word(0)).toBe('MThd')
    expect(view.getUint16(8)).toBe(1)
    expect(view.getUint16(10)).toBe(ROWS.length + 1)
    expect(tracks()).toHaveLength(ROWS.length + 1)
  })

  it('holds the tempo and every step of both bars', () => {
    const [tempo, ...rows] = tracks()
    expect(Math.round(60_000_000 / (tempo.tempo ?? 1))).toBe(INITIAL_PATTERN.tempo)
    rows.forEach((track, row) => {
      const starts = track.notes.filter(event => (event.status & 0xf0) === 0x90)
      const steps = INITIAL_PATTERN.steps[ROWS[row]].flatMap((on, step) => (on ? [step] : []))
      expect(starts.map(event => event.at / 24)).toEqual([...steps, ...steps.map(step => step + STEPS)])
      expect(track.notes).toHaveLength(starts.length * 2)
      expect(track.length).toBe(2 * STEPS * 24)
    })
  })
})
