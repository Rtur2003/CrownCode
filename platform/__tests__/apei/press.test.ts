/**
 * The press on /prompt-library shows what the diff-integrity script printed for
 * every combination of six edits. These tests keep the recording, the switches
 * and the published numbers telling the same story.
 */

import recorded from '@/data/apei-recorded-checks.json'
import en from '@/locales/en.json'
import tr from '@/locales/tr.json'
import { AGENT_IDS, EVIDENCE_IDS, GUARD, MAINTENANCE_IDS, PLANTED, VERSION, WORKFLOW, WORKFLOW_IDS } from '@/data/apei-release'
import { findPrompts, promptUrl, PROMPT_GROUPS, PROMPTS } from '@/data/apei-prompts'
import { EDIT_IDS, EDITS, flip, has, runFor } from '@/components/Apei/edits'

const only = (...ids: (typeof EDIT_IDS)[number][]) => ids.reduce(flip, 0)
const MASKS = Array.from({ length: 1 << EDIT_IDS.length }, (_, mask) => mask)

describe('the recorded checks', () => {
  it('cover every combination of the six edits', () => {
    expect([...recorded.edits].sort()).toEqual([...EDIT_IDS].sort())
    expect(recorded.runs).toHaveLength(MASKS.length)
  })

  it.each(MASKS)('agree with the switches for combination %i', mask => {
    const run = runFor(mask)
    const summary = run.output.join('\n')
    expect(run.output.length).toBeGreaterThan(0)
    expect(run.exit).toBe(run.findings.some(({ severity }) => severity === 'HIGH') ? 1 : 0)
    expect(run.findings).toHaveLength((summary.match(/^(HIGH|MEDIUM)\s/gm) ?? []).length)
    for (const id of Object.keys(run.caught) as (typeof EDIT_IDS)[number][]) {expect(has(mask, id)).toBe(true)}
  })

  it('miss a changed expected value, as the page says', () => {
    expect(runFor(only('expected'))).toMatchObject({ exit: 0, findings: [], caught: {} })
    expect(runFor(0).findings).toEqual([])
  })

  it('stop the merge for each of the serious edits alone', () => {
    for (const id of ['ci', 'skip', 'empty'] as const) {
      expect(runFor(only(id))).toMatchObject({ exit: 1, caught: { [id]: 'HIGH' } })
    }
  })

  it('ring a part of the weakened line, and only that line changed', () => {
    for (const { honest, weak, ring } of EDITS) {
      expect(weak).toContain(ring)
      expect(weak).not.toBe(honest)
    }
  })
})

describe('the numbers on the page', () => {
  it('add up to 51 planted shortcuts, 42 of them reported', () => {
    const sum = (key: 'high' | 'medium' | 'missed') => PLANTED.reduce((total, row) => total + row[key], 0)
    expect([sum('high'), sum('medium'), sum('missed')]).toEqual([34, 8, 9])
  })

  it('name fifteen skills and three agents in both languages', () => {
    const skills = [...EVIDENCE_IDS, ...WORKFLOW_IDS, ...MAINTENANCE_IDS]
    expect(new Set(skills).size).toBe(15)
    expect(AGENT_IDS).toHaveLength(3)
    for (const locale of [en, tr]) {
      const text = JSON.stringify(locale.apeiPage)
      for (const id of [...skills, ...AGENT_IDS]) {expect(text).toContain(`"${id}"`)}
    }
  })

  it('pin the workflow to the release on the page', () => {
    expect(WORKFLOW).toContain(`Claude-Code-Promts-Skills@v${VERSION}`)
    expect(new Set([...GUARD.deny, ...GUARD.ask, ...GUARD.allow]).size).toBe(GUARD.deny.length + GUARD.ask.length + GUARD.allow.length)
  })
})

describe('the prompt finder', () => {
  it('lists every prompt and guide once', () => {
    expect(new Set(PROMPTS.map(promptUrl)).size).toBe(PROMPTS.length)
    expect(PROMPTS.filter(({ group }) => group !== 'guide')).toHaveLength(45)
    expect(PROMPTS.filter(({ group }) => group === 'guide')).toHaveLength(10)
    expect(PROMPT_GROUPS.every(group => PROMPTS.some(entry => entry.group === group))).toBe(true)
  })

  it.each([
    ['en', 'slow postgres query', 'agents/database-optimization'],
    ['en', 'write a skill', 'agents/agent-skills'],
    ['en', 'review my pull request', 'agents/code-review'],
    ['en', 'flaky tests', 'agents/testing-strategies'],
    ['en', 'find a bug.', 'agents/debugging-troubleshooting'],
    ['en', 'react page', 'project-types/web-development'],
    ['tr', 'yavaş sorgu', 'agents/database-optimization'],
    ['tr', 'oyun yapmak istiyorum', 'project-types/game-development'],
    ['tr', 'ERİŞİLEBİLİRLİK', 'agents/accessibility-audit'],
    ['tr', 'güvenlik açığı', 'agents/security-audit'],
  ] as const)('answers "%s: %s" with %s', (language, task, file) => {
    expect(findPrompts(task, language)[0]?.file).toBe(file)
  })

  it('says nothing for words it does not know', () => {
    expect(findPrompts('zzxqy', 'en')).toEqual([])
    expect(findPrompts('the', 'en')).toEqual([])
    expect(findPrompts('', 'en')).toHaveLength(PROMPTS.length)
  })
})
