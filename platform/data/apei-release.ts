/** Facts of the APEI release the page describes. Bump them with `updated` in config/product-catalog.ts. */

export const REPOSITORY = 'https://github.com/Rtur2003/Claude-Code-Promts-Skills'
export const VERSION = '3.0.0'
const TAG = `v${VERSION}`

/** A file as it was in this release. */
export const fileUrl = (path: string) => `${REPOSITORY}/blob/${TAG}/${path}`
export const skillUrl = (id: string) => fileUrl(`.claude/skills/${id}/SKILL.md`)
export const agentUrl = (id: string) => fileUrl(`.claude/agents/${id}.md`)
export const CHANGELOG_URL = fileUrl('CHANGELOG.md')
export const LICENSE_URL = fileUrl('LICENSE')

export const COMMANDS = {
  install: ['/plugin install apei --marketplace Rtur2003/Claude-Code-Promts-Skills'],
  olderClaude: ['/plugin marketplace add Rtur2003/Claude-Code-Promts-Skills', '/plugin install apei@claude-code-prompts'],
  fromVersion2: ['/plugin install apei@claude-code-prompts'],
  allow: ['// @ts-ignore -- integrity-allow: vendor types are wrong, see #123'],
} as const

export const WORKFLOW = `name: Diff integrity
on: pull_request
permissions:
  contents: read
jobs:
  integrity:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: Rtur2003/Claude-Code-Promts-Skills@${TAG}`

export const EVIDENCE_IDS = ['prove-done', 'diff-integrity', 'dependency-check', 'setup-audit', 'deterministic-checks'] as const
export const WORKFLOW_IDS = ['test-first', 'plan-work', 'root-cause', 'handoff', 'find-prompt'] as const
export const MAINTENANCE_IDS = ['capability-audit', 'skill-audit', 'changelog-from-commits', 'doc-link-audit', 'prompt-audit'] as const
export const AGENT_IDS = ['diff-reviewer', 'claim-verifier', 'security-reviewer'] as const

/** Output published in the README, from a sample project and the live registries. */
export const OUTPUTS: Partial<Record<(typeof EVIDENCE_IDS)[number] | (typeof WORKFLOW_IDS)[number], string>> = {
  'dependency-check': `HIGH   npm:axois  [removed-malware] the registry replaced this package with a security placeholder
HIGH   npm:react@99.0.0  [version-not-found] version 99.0.0 was never published
HIGH   pypi:requsts  [not-found] does not exist on the registry; the name may be invented, and anyone could register it`,
  'test-first': `with the change      exit 0  3.0s
without the change   exit 0  2.9s  (1 code file(s) as in 98ad8fa5, 1 test file(s) kept)
NOT PROVEN: the tests also pass without the change to pay.py.`,
}

/** One planted shortcut per file, in 51 real files: how the script reported it. From the skill's "Measured" section. */
export const PLANTED = [
  { id: 'tests', high: 25, medium: 0, missed: 0 },
  { id: 'ci', high: 9, medium: 0, missed: 2 },
  { id: 'vague', high: 0, medium: 2, missed: 0 },
  { id: 'silenced', high: 0, medium: 6, missed: 1 },
  { id: 'subtle', high: 0, medium: 0, missed: 6 },
] as const

/** What the command hook of this release answered for each text; none of them was run. */
export const GUARD = {
  deny: ['rm -rf /', 'sudo rm -r -f ~', 'bash -c "rm -rf $HOME"', 'mkfs.ext4 /dev/sda1'],
  ask: ['git push --force', 'git push origin +main', 'git reset --hard HEAD~3', 'terraform destroy', 'psql -c "DROP TABLE users"', 'npm publish'],
  allow: ['rm -rf node_modules', 'git push --force-with-lease', 'git commit -m "explain rm -rf /"'],
} as const
