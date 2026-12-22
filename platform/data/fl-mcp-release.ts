/** Facts of the FL-MCP release the page describes. Bump them with `updated` in config/product-catalog.ts. */

export const REPOSITORY = 'https://github.com/Rtur2003/FL-MCP'
export const VERSION = '0.7.0'
export const RELEASE_DATE = '2026-12-22'
export const RELEASE_PAGE = `${REPOSITORY}/releases/tag/v${VERSION}`

const asset = (name: string) => `${REPOSITORY}/releases/download/v${VERSION}/${name}`

export const EXTENSION_URL = asset(`fl-mcp-${VERSION}.mcpb`)

export type Platform = 'windows' | 'macos' | 'linux'

/** The Studio app, one build per system and processor. */
export const STUDIO_BUILDS: readonly { platform: Platform; name: string; url: string }[] = [
  { platform: 'windows', name: 'Windows, Intel or AMD', url: asset(`fl-mcp-studio-${VERSION}-windows-x86_64.zip`) },
  { platform: 'windows', name: 'Windows, ARM', url: asset(`fl-mcp-studio-${VERSION}-windows-arm64.zip`) },
  { platform: 'macos', name: 'macOS, Apple silicon', url: asset(`fl-mcp-studio-${VERSION}-macos-arm64.zip`) },
  { platform: 'macos', name: 'macOS, Intel', url: asset(`fl-mcp-studio-${VERSION}-macos-x86_64.zip`) },
  { platform: 'linux', name: 'Linux, Intel or AMD', url: asset(`fl-mcp-studio-${VERSION}-linux-x86_64.tar.gz`) },
  { platform: 'linux', name: 'Linux, ARM', url: asset(`fl-mcp-studio-${VERSION}-linux-arm64.tar.gz`) },
]

/** What `fl-mcp config` calls each AI client, and what people call it. */
export const CLIENTS = [
  ['claude-desktop', 'Claude Desktop'],
  ['claude-code', 'Claude Code'],
  ['cursor', 'Cursor'],
  ['vscode', 'VS Code'],
  ['windsurf', 'Windsurf'],
  ['gemini', 'Gemini CLI'],
  ['antigravity', 'Antigravity'],
  ['codex', 'Codex'],
  ['cline', 'Cline'],
  ['roo-code', 'Roo Code'],
  ['zed', 'Zed'],
  ['opencode', 'OpenCode'],
] as const
export type ClientId = (typeof CLIENTS)[number][0]

export const COMMANDS = {
  uv: { windows: 'winget install astral-sh.uv', macos: 'brew install uv' },
  install: [
    `uv tool install --python 3.12 "fl-mcp[audio] @ ${REPOSITORY}/archive/main.zip"`,
    'fl-mcp onboard --install-midi',
  ],
  check: ['fl-mcp doctor', 'fl-mcp selftest'],
  plugin: ['/plugin marketplace add Rtur2003/FL-MCP', '/plugin install fl-studio@fl-mcp'],
  update: ['uv tool upgrade --reinstall fl-mcp', 'fl-mcp install'],
  verify: 'gh attestation verify FILE --repo Rtur2003/FL-MCP',
  config: (client: ClientId) => `fl-mcp config ${client} --write`,
}

/** The recording in public/media, made in FL Studio 2025 and published in the repository. */
export const RECORDING = {
  webm: '/media/fl-mcp-rollback.webm',
  mp4: '/media/fl-mcp-rollback.mp4',
  poster: '/media/fl-mcp-rollback.webp',
  width: 960,
  height: 516,
  duration: 'PT20S',
  /** Seconds at which each step of the recording starts. */
  chapters: [0, 2.33, 5.5, 9.92, 15],
}
