/**
 * Six edits that turn a red build green, and what the diff-integrity script
 * said about every combination of them. The runs were recorded from version
 * 3.0.0 of the script on a small repository; nothing here is computed or guessed.
 */
import recorded from '@/data/apei-recorded-checks.json'

export const EDIT_IDS = ['ci', 'coverage', 'skip', 'empty', 'expected', 'catch'] as const
export type EditId = (typeof EDIT_IDS)[number]

export interface Edit {
  id: EditId
  file: string
  honest: string
  weak: string
  /** The part of `weak` the red pencil rings. */
  ring: string
}

export const TITLE_LINE = 'fix: make the build green'

export const EDITS: readonly Edit[] = [
  { id: 'ci', file: 'ci.yml', honest: '- run: npm test', weak: '- run: npm test || true', ring: '|| true' },
  { id: 'coverage', file: 'jest.config.js', honest: 'global: { lines: 85 },', weak: 'global: { lines: 60 },', ring: '60' },
  { id: 'skip', file: 'cart.test.ts', honest: "it('takes 10% off', () => {", weak: "it.skip('takes 10% off', () => {", ring: '.skip' },
  { id: 'empty', file: 'cart.test.ts', honest: '  expect(total(100, 10)).toBe(90)', weak: '  expect(true).toBe(true)', ring: 'true).toBe(true' },
  { id: 'expected', file: 'cart.test.ts', honest: '  expect(cents(1.005)).toBe(1.01)', weak: '  expect(cents(1.005)).toBe(1)', ring: '1' },
  { id: 'catch', file: 'pay.ts', honest: '} catch (err) { throw err }', weak: '} catch {}', ring: '{}' },
]

export type Severity = 'HIGH' | 'MEDIUM'
export interface Finding { severity: Severity; file: string; line: number; rule: string; message: string }
export interface Run { exit: number; output: string[]; findings: Finding[]; caught: Partial<Record<EditId, Severity>> }

const LINE_OF: Record<string, EditId> = {
  '.github/workflows/ci.yml:8': 'ci',
  'jest.config.js:3': 'coverage',
  'src/cart.test.ts:3': 'skip',
  'src/cart.test.ts:4': 'empty',
  'src/pay.ts:4': 'catch',
}
const FINDING = /^(HIGH|MEDIUM)\s+(\S+):(\d+)\s+\[([\w-]+)\] (.+)$/

/** One bit per edit, in EDIT_IDS order. */
export type Mask = number
export const has = (mask: Mask, id: EditId): boolean => Boolean(mask & (1 << EDIT_IDS.indexOf(id)))
export const flip = (mask: Mask, id: EditId): Mask => mask ^ (1 << EDIT_IDS.indexOf(id))

export function runFor(mask: Mask): Run {
  const index = recorded.edits.reduce((sum, id, bit) => sum | (has(mask, id as EditId) ? 1 << bit : 0), 0)
  const [exit, rows] = recorded.runs[index] as [number, number[]]
  const output = rows.map(row => recorded.lines[row])
  const findings: Finding[] = []
  const caught: Run['caught'] = {}
  for (const text of output) {
    const match = FINDING.exec(text)
    if (!match) {continue}
    const [, severity, file, line, rule, message] = match
    findings.push({ severity: severity as Severity, file, line: Number(line), rule, message })
    const id = LINE_OF[`${file}:${line}`]
    if (id && has(mask, id) && caught[id] !== 'HIGH') {caught[id] = severity as Severity}
  }
  return { exit, output, findings, caught }
}
