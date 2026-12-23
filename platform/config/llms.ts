/**
 * /llms.txt: a plain Markdown map of the site for AI assistants, built from
 * the catalog and the English texts so it always matches the pages.
 */

import { PRODUCT_CATALOG, resolveProduct } from '@/config/product-catalog'
import { AUTHOR_NAME, GITHUB_URL, SITE_NAME, localizedUrl } from '@/config/site'
import * as apei from '@/data/apei-release'
import * as flMcp from '@/data/fl-mcp-release'
import en from '@/locales/en.json'

const code = (lines: readonly string[]) => ['```', ...lines, '```']

export function buildLlmsTxt(): string {
  const projects = PRODUCT_CATALOG.map(entry => {
    const { title, description } = resolveProduct(entry, en)
    return `- [${title}](${entry.href.startsWith('/') ? localizedUrl(entry.href, 'en') : entry.href}): ${description}`
  })

  return [
    `# ${SITE_NAME}`,
    '',
    `> Independent projects by ${AUTHOR_NAME} for sound, data and the web.`,
    '',
    'Every page has a Turkish address without a prefix and an English one under `/en`.',
    '',
    '## Projects',
    '',
    ...projects,
    '',
    `## Install FL-MCP ${flMcp.VERSION}`,
    '',
    'Needs FL Studio 2024 or later and uv. Close FL Studio first. Install it from GitHub; this project is not on PyPI.',
    '',
    ...code([...flMcp.COMMANDS.install, ...flMcp.COMMANDS.check]),
    '',
    `Setup for each AI client: ${localizedUrl('/fl-mcp', 'en')}#setup`,
    '',
    `## Install APEI ${apei.VERSION}`,
    '',
    'Type this in Claude Code 2.1.275 or later. It needs Python 3.10 or later and git; checking pyproject.toml or Cargo.toml takes Python 3.11.',
    '',
    ...code(apei.COMMANDS.install),
    '',
    `GitHub Action, older versions and other agents: ${localizedUrl('/prompt-library', 'en')}#setup`,
    '',
    '## Source code',
    '',
    `- [FL-MCP](${flMcp.REPOSITORY}): MIT`,
    `- [APEI](${apei.REPOSITORY}): MIT`,
    `- [Everything else](${GITHUB_URL})`,
    '',
  ].join('\n')
}
