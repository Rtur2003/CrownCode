/**
 * The prompts and guides in the APEI repository, for the finder on its page.
 * `file` is the path under prompts/english without `-prompt.md` (or `.md` for guides).
 */
import { fileUrl } from './apei-release'

export const PROMPT_GROUPS = ['build', 'improve', 'decide', 'claude', 'guide'] as const
export type PromptGroup = (typeof PROMPT_GROUPS)[number]

export interface PromptEntry {
  file: string
  name: string
  group: PromptGroup
  en: string
  tr: string
  /** Words people search with that the text above does not hold. */
  also?: string
}

export const PROMPTS: readonly PromptEntry[] = [
  { group: 'build', file: 'project-types/web-development', name: 'Web Development', en: 'A page or component in React, Vue, Angular or Svelte', tr: 'React, Vue, Angular ya da Svelte ile sayfa veya bileşen', also: 'frontend css tailwind nextjs vite site' },
  { group: 'build', file: 'project-types/api-development', name: 'API Development', en: 'A REST, GraphQL or gRPC endpoint', tr: 'REST, GraphQL veya gRPC uç noktası', also: 'backend hono fastify express oauth server sunucu' },
  { group: 'build', file: 'agents/api-design-graphql', name: 'API Design & GraphQL', en: 'The contract and schema of an API before the code', tr: 'Koddan önce API sözleşmesi ve şeması', also: 'openapi rest' },
  { group: 'build', file: 'agents/fullstack-development', name: 'Full-Stack Development', en: 'An app from the interface down to the server', tr: 'Arayüzden sunucuya bütün bir uygulama', also: 'web app frontend backend auth' },
  { group: 'build', file: 'project-types/mobile-development', name: 'Mobile', en: 'iOS and Android, native or with React Native, Flutter or KMP', tr: 'iOS ve Android; yerel, React Native, Flutter ya da KMP ile', also: 'swift kotlin compose app mobil telefon' },
  { group: 'build', file: 'project-types/desktop-development', name: 'Desktop Apps', en: 'Tauri, Electron, .NET MAUI or Qt', tr: 'Tauri, Electron, .NET MAUI veya Qt ile masaüstü uygulaması', also: 'windows macos linux exe' },
  { group: 'build', file: 'project-types/data-science-ml', name: 'Data Science & ML', en: 'Training, evaluating and serving a model', tr: 'Model eğitme, değerlendirme ve yayına alma', also: 'python pytorch sklearn machine learning yapay zeka' },
  { group: 'build', file: 'agents/ai-llm-integration', name: 'AI & LLM Integration', en: 'RAG, agents or a language model inside a product', tr: 'Ürün içinde RAG, ajan veya dil modeli', also: 'claude openai embedding chatbot yapay zeka' },
  { group: 'build', file: 'agents/data-engineering', name: 'Data Engineering', en: 'Pipelines, streaming and data quality', tr: 'Veri hatları, akış ve veri kalitesi', also: 'etl kafka airflow dbt spark' },
  { group: 'build', file: 'project-types/devops-cicd', name: 'DevOps & CI/CD', en: 'Docker, Kubernetes, OpenTofu, GitHub Actions, Cloudflare', tr: 'Docker, Kubernetes, OpenTofu, GitHub Actions, Cloudflare', also: 'deploy pipeline terraform yayın' },
  { group: 'build', file: 'agents/cloud-infrastructure', name: 'Cloud & Infrastructure', en: 'Several regions, infrastructure as code, cloud cost', tr: 'Çok bölgeli kurulum, kodla altyapı, bulut maliyeti', also: 'aws gcp azure terraform' },
  { group: 'build', file: 'project-types/database-sql', name: 'Database & SQL', en: 'A data model, queries and migrations', tr: 'Veri modeli, sorgu ve migration', also: 'postgres postgresql sqlite pgvector veritabanı' },
  { group: 'build', file: 'project-types/game-development', name: 'Game Development', en: 'Unity, Unreal, Godot or Bevy, netcode included', tr: 'Unity, Unreal, Godot veya Bevy; ağ kodu dahil', also: 'oyun multiplayer' },
  { group: 'build', file: 'project-types/embedded-iot', name: 'Embedded & IoT', en: 'Firmware for ESP-IDF, Zephyr or Embassy', tr: 'ESP-IDF, Zephyr veya Embassy için firmware', also: 'esp32 mcu rtos mqtt gömülü arduino' },
  { group: 'build', file: 'project-types/blockchain-web3', name: 'Blockchain & Web3', en: 'Solidity contracts, tested with Foundry', tr: 'Foundry ile sınanan Solidity sözleşmeleri', also: 'ethereum l2 smart contract akıllı' },
  { group: 'build', file: 'project-types/general-software-development', name: 'General Software', en: 'Everything else, in any language', tr: 'Diğer her şey, dilden bağımsız', also: 'python go rust java c# cli' },

  { group: 'improve', file: 'agents/code-review', name: 'Code Review', en: 'Review a pull request or a change set', tr: 'Pull request veya değişiklik incelemesi', also: 'pr diff inceleme' },
  { group: 'improve', file: 'agents/security-audit', name: 'Security Audit', en: 'Find what an attacker could use', tr: 'Saldırganın kullanabileceği açıkları bulma', also: 'vulnerability xss sql injection auth güvenlik oauth' },
  { group: 'improve', file: 'agents/debugging-troubleshooting', name: 'Debugging & Troubleshooting', en: 'Find the root cause of a bug or an incident', tr: 'Hatanın veya kesintinin asıl nedenini bulma', also: 'error crash hata ayıklama bug' },
  { group: 'improve', file: 'agents/refactoring', name: 'Refactoring', en: 'Make code simpler without changing what it does', tr: 'Davranışı değiştirmeden kodu sadeleştirme', also: 'clean cleanup technical debt temizlik' },
  { group: 'improve', file: 'agents/testing-strategies', name: 'Testing', en: 'Decide what to test, and fix flaky tests', tr: 'Neyin test edileceğine karar verme, oynak testleri düzeltme', also: 'unit e2e playwright jest vitest coverage' },
  { group: 'improve', file: 'agents/performance-optimization', name: 'Performance', en: 'Slow pages, slow servers, high bills', tr: 'Yavaş sayfa, yavaş sunucu, kabarık fatura', also: 'latency memory bundle speed hız core web vitals' },
  { group: 'improve', file: 'agents/database-optimization', name: 'Database Optimization', en: 'Schemas, indexes and slow queries', tr: 'Şema, indeks ve yavaş sorgu', also: 'postgres sql explain veritabanı' },
  { group: 'improve', file: 'agents/migration-upgrade', name: 'Migration & Upgrade', en: 'Move to a new framework, runtime or database', tr: 'Yeni framework, çalışma ortamı veya veritabanına geçiş', also: 'major version react next sürüm yükseltme' },
  { group: 'improve', file: 'agents/monitoring-observability', name: 'Monitoring & Observability', en: 'Logs, metrics, traces and alerts', tr: 'Log, metrik, iz ve uyarı', also: 'opentelemetry grafana sentry izleme' },
  { group: 'improve', file: 'agents/error-handling-resilience', name: 'Error Handling & Resilience', en: 'Retries, timeouts and a planned way to fail', tr: 'Yeniden deneme, zaman aşımı ve kontrollü hata', also: 'circuit breaker fallback dayanıklılık' },
  { group: 'improve', file: 'agents/accessibility-audit', name: 'Accessibility Audit', en: 'WCAG, keyboard and screen readers', tr: 'WCAG, klavye ve ekran okuyucu', also: 'a11y contrast erişilebilirlik' },

  { group: 'decide', file: 'agents/architecture-patterns', name: 'Architecture Patterns', en: 'System design and its trade-offs', tr: 'Sistem tasarımı ve ödünleri', also: 'microservices monolith event mimari' },
  { group: 'decide', file: 'agents/technology-stack', name: 'Technology Stack', en: 'Choose a tool or a library', tr: 'Araç veya kütüphane seçme', also: 'framework compare which hangi' },
  { group: 'decide', file: 'agents/ui-design-systems', name: 'UI/UX & Design Systems', en: 'Tokens, components and themes', tr: 'Token, bileşen ve tema', also: 'figma css design tasarım' },
  { group: 'decide', file: 'agents/documentation', name: 'Documentation', en: 'A README, a guide or an API reference', tr: 'README, kılavuz veya API belgesi', also: 'docs doküman yazı' },
  { group: 'decide', file: 'agents/git-version-control', name: 'Git & Version Control', en: 'Branches, commits and releases', tr: 'Dal, commit ve sürüm düzeni', also: 'merge rebase conventional commits' },
  { group: 'decide', file: 'agents/developer-experience-tooling', name: 'Developer Experience', en: 'Linting, setup and onboarding', tr: 'Lint, kurulum ve ekibe alıştırma', also: 'eslint prettier devcontainer dx' },
  { group: 'decide', file: 'agents/monorepo-complex-projects', name: 'Monorepo & Complex Projects', en: 'One change across many packages', tr: 'Birçok pakete yayılan tek değişiklik', also: 'turborepo nx pnpm workspace' },
  { group: 'decide', file: 'agents/compliance-governance', name: 'Compliance & Governance', en: 'GDPR, HIPAA, SOC 2 and PCI scope', tr: 'KVKK ve GDPR, HIPAA, SOC 2, PCI kapsamı', also: 'privacy gizlilik legal' },
  { group: 'decide', file: 'agents/evidence-driven-research', name: 'Evidence-Driven Research', en: 'A question whose answer has to be right, with sources', tr: 'Cevabı doğru olmak zorunda olan soru, kaynağıyla', also: 'compare product research araştırma karşılaştırma' },

  { group: 'claude', file: 'agents/claude-agent-system', name: 'Agent System', en: 'The core prompt; start here and add one specialist', tr: 'Temel prompt; buradan başla, bir uzman ekle', also: 'base autonomous başlangıç' },
  { group: 'claude', file: 'agents/agent-quick-reference.md', name: 'Quick Reference', en: 'The core in about a thousand tokens', tr: 'Temelin bin token kadarlık özeti', also: 'short kısa' },
  { group: 'claude', file: 'agents/claude-code-workflow', name: 'Claude Code Workflow', en: 'CLAUDE.md, rules, settings and permissions', tr: 'CLAUDE.md, kurallar, ayarlar ve izinler', also: 'settings.json config' },
  { group: 'claude', file: 'agents/claude-code-modes', name: 'Thinking & Planning', en: 'Effort levels and plan mode', tr: 'Effort düzeyleri ve plan modu', also: 'ultrathink adaptive düşünme' },
  { group: 'claude', file: 'agents/agent-skills', name: 'Agent Skills', en: 'Write or fix a skill', tr: 'Skill yazma veya düzeltme', also: 'skill.md' },
  { group: 'claude', file: 'agents/mcp-integration', name: 'MCP Integration', en: 'Connect a database, a browser or an API', tr: 'Veritabanı, tarayıcı veya API bağlama', also: 'server tool model context protocol' },
  { group: 'claude', file: 'agents/hooks-automation', name: 'Hooks & Automation', en: 'Run or block something on every edit', tr: 'Her düzenlemede bir şey çalıştırma veya engelleme', also: 'pretooluse lint' },
  { group: 'claude', file: 'agents/claude-code-plugins', name: 'Claude Code Plugins', en: 'Package skills, agents and hooks to share', tr: 'Skill, ajan ve hook’ları paylaşmak için paketleme', also: 'marketplace' },
  { group: 'claude', file: 'agents/multi-agent-orchestration', name: 'Multi-Agent Orchestration', en: 'Several agents at once, or a writer and a reviewer', tr: 'Aynı anda birkaç ajan ya da yazan ve inceleyen', also: 'subagent parallel workflow paralel' },

  { group: 'guide', file: 'workflows/claude-code-setup-guide.md', name: 'Claude Code Setup', en: 'Set up Claude Code for a repository', tr: 'Bir depo için Claude Code kurulumu', also: 'install' },
  { group: 'guide', file: 'workflows/model-selection-guide.md', name: 'Model Selection', en: 'Which model, and how much effort', tr: 'Hangi model, ne kadar effort', also: 'opus sonnet haiku fable price fiyat' },
  { group: 'guide', file: 'workflows/claude-code-native-features-guide.md', name: 'Native Features', en: 'What a current Claude Code build can already do', tr: 'Güncel Claude Code’un kendi başına yapabildikleri', also: 'rewind headless plan' },
  { group: 'guide', file: 'workflows/agent-sdk-guide.md', name: 'Agent SDK', en: 'Build an agent in Python or TypeScript', tr: 'Python veya TypeScript ile ajan yazma', also: 'query sdk' },
  { group: 'guide', file: 'workflows/prompt-selector-guide.md', name: 'Prompt Selector', en: 'How to combine two prompts without conflict', tr: 'İki prompt’u çakıştırmadan birleştirme', also: 'choose combine' },
  { group: 'guide', file: 'workflows/iterative-development-guide.md', name: 'Iterative Development', en: 'Work in small steps that can be checked', tr: 'Denetlenebilir küçük adımlarla çalışma', also: 'loop agile' },
  { group: 'guide', file: 'workflows/troubleshooting-guide.md', name: 'Troubleshooting', en: 'What to do when a prompt goes wrong', tr: 'Prompt beklendiği gibi çalışmadığında ne yapılır', also: 'problem sorun' },
  { group: 'guide', file: 'workflows/best-practices-customization-guide.md', name: 'Customization', en: 'Adapt a prompt to your own team', tr: 'Prompt’u kendi ekibine uyarlama', also: 'best practices' },
  { group: 'guide', file: 'workflows/ecosystem-discovery-guide.md', name: 'Capability Discovery', en: 'Judge a skill, plugin or MCP server before you install it', tr: 'Skill, eklenti veya MCP sunucusunu kurmadan önce tartma', also: 'evaluate toolkit' },
  { group: 'guide', file: 'workflows/reference-resources.md', name: 'Reference Resources', en: 'The sources, and one AGENTS.md for every tool', tr: 'Kaynaklar ve her araç için tek AGENTS.md', also: 'cursor codex aider' },
]

export const promptUrl = ({ file }: PromptEntry) => fileUrl(`prompts/english/${file.endsWith('.md') ? file : `${file}-prompt.md`}`)

const fold = (text: string) => text.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const SMALL = new Set(['a', 'an', 'the', 'to', 'our', 'my', 'of', 'for', 'in', 'on', 'and', 'or', 'with', 'is', 'it', 've', 'bir', 'icin', 'ile', 'bu', 'da', 'de', 'add', 'ekle'])

/** Prompts that fit the words of a task, best first. Empty text returns everything in catalogue order. */
export function findPrompts(task: string, language: 'en' | 'tr'): PromptEntry[] {
  const words = fold(task).split(/[^\p{L}\p{N}#+.]+/u).map(word => word.replace(/\.+$/, '')).filter(word => word.length > 1 && !SMALL.has(word))
  if (words.length === 0) {return task.trim() ? [] : [...PROMPTS]}
  const scored = PROMPTS.map((entry, order) => {
    const parts: [string[], number][] = [[fold(entry.name).split(/[\s&/-]+/), 5], [fold(entry[language]).split(/[\s,;’']+/), 3], [fold(`${entry.also ?? ''} ${language === 'tr' ? entry.en : entry.tr}`).split(/[\s,;’']+/), 2]]
    let score = 0
    for (const word of words) {
      score += Math.max(0, ...parts.map(([tokens, weight]) => (tokens.some(token => token.startsWith(word) || (token.length > 3 && word.startsWith(token))) ? weight : 0)))
    }
    return { entry, score, order }
  })
  return scored.filter(({ score }) => score > 0).sort((a, b) => b.score - a.score || a.order - b.order).map(({ entry }) => entry)
}
