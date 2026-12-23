// FL-MCP: a playable 3D console that shows draft, apply and rollback, then the
// real recording, the tools, the setup and the limits. Release facts come from
// data/fl-mcp-release.ts, words from the locale files.

import React, { useEffect, useState, type CSSProperties } from 'react'
import type { NextPage } from 'next'
import Link from 'next/link'
import { MainLayout } from '@/components/Layout/MainLayout'
import { ClientCommand } from '@/components/FlMcp/ClientCommand'
import { ConsoleStage } from '@/components/FlMcp/ConsoleStage'
import { Recording } from '@/components/FlMcp/Recording'
import { CodeText } from '@/components/UI/CodeText'
import { CommandBlock } from '@/components/UI/CommandBlock'
import { worldLook } from '@/config/showroom-worlds'
import { localizedUrl, SITE_URL, SPONSORS_URL } from '@/config/site'
import { useLanguage } from '@/context/LanguageContext'
import { COMMANDS, EXTENSION_URL, RECORDING, RELEASE_DATE, RELEASE_PAGE, REPOSITORY, STUDIO_BUILDS, VERSION, type Platform } from '@/data/fl-mcp-release'
import show from '@/styles/components/showcase.module.css'
import styles from '@/styles/pages/fl-mcp-stage.module.css'

const LOOK = worldLook({ id: 'fl-mcp' })
const PALETTE = { '--world-base': LOOK.base, '--world-accent': LOOK.accent } as CSSProperties

/** The text face has old-style figures, which make a version number hard to read. */
const Versioned: React.FC<{ text: string }> = ({ text }) => {
  const [before, after] = text.split('{version}')
  return <>{before}<span className={show.version}>{VERSION}</span>{after}</>
}

const Out: React.FC<{ href: string; className?: string; children: React.ReactNode }> = ({ href, className = show.link, children }) => (
  <a className={className} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
)

function platformOf(agent: string): Platform | null {
  if (/windows/i.test(agent)) {return 'windows'}
  if (/mac os/i.test(agent) && !/iphone|ipad/i.test(agent)) {return 'macos'}
  return /linux/i.test(agent) && !/android/i.test(agent) ? 'linux' : null
}

const FlMcpPage: NextPage = () => {
  const { t, language } = useLanguage()
  const copy = t.flMcpPage
  const { setup } = copy
  const words = { copy: setup.copy, copied: setup.copied }
  const [platform, setPlatform] = useState<Platform | null>(null)
  useEffect(() => setPlatform(platformOf(navigator.userAgent)), [])

  const page = localizedUrl('/fl-mcp', language)
  const schema = [{
    '@type': 'VideoObject',
    '@id': `${page}#recording`,
    name: copy.recording.videoName,
    description: copy.recording.text,
    thumbnailUrl: `${SITE_URL}${RECORDING.poster}`,
    contentUrl: `${SITE_URL}${RECORDING.mp4}`,
    uploadDate: `${RELEASE_DATE}T00:00:00+03:00`,
    duration: RECORDING.duration,
    about: { '@id': `${page}#app` },
  }]

  return (
    <MainLayout title={copy.meta.title} description={copy.meta.description} image={language === 'en' ? '/og/fl-mcp-en.jpg' : '/og/fl-mcp.jpg'} schema={schema}>
      <div className={`${show.page} ${styles.theme}`} style={PALETTE}>
        <ConsoleStage copy={copy.console}>
          <header className={styles.intro}>
            <h1 className={show.title}>FL-MCP <span className={show.titleLine}>{copy.stage.line}</span></h1>
            <div className={show.pitch}>
              <p className={show.lead}>{copy.stage.lead}</p>
              <p className={show.starts}>
                <a className={show.primary} href="#setup">{copy.stage.setup}</a>
                <Out href={REPOSITORY}>{copy.stage.source}</Out>
              </p>
              <p className={show.facts}><Versioned text={copy.stage.facts} /></p>
            </div>
          </header>
        </ConsoleStage>

        <div className={show.sheet}>
          <section aria-labelledby="recording">
            <div className={show.head}>
              <h2 id="recording">{copy.recording.heading}</h2>
              <p>{copy.recording.text}</p>
            </div>
            <Recording label={copy.recording.videoLabel} chapters={copy.recording.chapters} />
          </section>

          <section className={styles.control} aria-labelledby="control">
            <h2 id="control">{copy.control.heading}</h2>
            <dl className={`${show.terms} ${styles.controlTerms}`}>
              {copy.control.items.map(item => <div key={item.name}><dt>{item.name}</dt><dd><CodeText>{item.text}</CodeText></dd></div>)}
            </dl>
          </section>

          <section className={show.section} aria-labelledby="tools">
            <div className={show.head}>
              <h2 id="tools">{copy.tools.heading}</h2>
              <p>{copy.tools.text}</p>
            </div>
            <div className={show.tools}>
              {copy.tools.groups.map(group => (
                <div key={group.name} className={show.toolGroup}>
                  <h3>{group.name}</h3>
                  <dl>
                    {group.tools.map(tool => <div key={tool.id}><dt>{tool.id}</dt><dd><CodeText>{tool.text}</CodeText></dd></div>)}
                  </dl>
                </div>
              ))}
            </div>
          </section>

          <section className={show.section} aria-labelledby="playbooks">
            <div className={show.head}>
              <h2 id="playbooks">{copy.playbooks.heading}</h2>
              <p><CodeText>{copy.playbooks.text}</CodeText></p>
            </div>
            <div>
              <dl className={styles.playbooks}>
                {copy.playbooks.groups.map(group => (
                  <div key={group.name}><dt>{group.name}</dt><dd>{group.items.map(item => <code key={item}>{item}</code>)}</dd></div>
                ))}
              </dl>
              <p className={show.prose}><CodeText>{copy.playbooks.agents}</CodeText></p>
              <p className={show.prose}>{copy.playbooks.genres}</p>
            </div>
          </section>

          <section className={show.section} aria-labelledby="news">
            <div className={show.head}>
              <h2 id="news"><Versioned text={copy.news.heading} /></h2>
              <p><Out href={RELEASE_PAGE}>{copy.news.link}</Out></p>
            </div>
            <dl className={show.terms}>
              {copy.news.items.map(item => <div key={item.name}><dt>{item.name}</dt><dd><CodeText>{item.text}</CodeText></dd></div>)}
            </dl>
          </section>

          <section id="setup" aria-labelledby="setup-heading">
            <div className={show.head}>
              <h2 id="setup-heading">{setup.heading}</h2>
              <p>{setup.needs}</p>
            </div>
            <ol className={styles.route}>
              <li>
                <h3>{setup.steps[0].name}</h3>
                <p>{setup.steps[0].text}</p>
                <div className={styles.pair}>
                  <div><h4>Windows</h4><CommandBlock lines={[COMMANDS.uv.windows]} label={`${setup.steps[0].name}, Windows`} {...words} /></div>
                  <div><h4>macOS</h4><CommandBlock lines={[COMMANDS.uv.macos]} label={`${setup.steps[0].name}, macOS`} {...words} /></div>
                </div>
              </li>
              <li>
                <h3>{setup.steps[1].name}</h3>
                <p><CodeText>{setup.steps[1].text}</CodeText></p>
                <CommandBlock lines={COMMANDS.install} label={setup.steps[1].name} {...words} />
                <p className={styles.small}><CodeText>{setup.unknown}</CodeText></p>
              </li>
              <li>
                <h3>{setup.steps[2].name}</h3>
                <p><CodeText>{setup.steps[2].text}</CodeText></p>
              </li>
              <li>
                <h3>{setup.steps[3].name}</h3>
                <p><CodeText>{setup.steps[3].text}</CodeText></p>
                <CommandBlock lines={COMMANDS.check} label={setup.steps[3].name} {...words} />
              </li>
            </ol>

            <div className={styles.ways}>
              <ClientCommand heading={setup.client} text={setup.clientText} {...words} />
              <div>
                <h3 className={styles.waysHead}>{setup.other}</h3>
                <details className={show.fold}>
                  <summary>{setup.plugin.name}</summary>
                  <p>{setup.plugin.text}</p>
                  <CommandBlock lines={COMMANDS.plugin} label={setup.plugin.name} {...words} />
                </details>
                <details className={show.fold}>
                  <summary>{setup.extension.name}</summary>
                  <p><CodeText>{setup.extension.text}</CodeText></p>
                  <p><Out href={EXTENSION_URL}>{setup.extension.link}</Out></p>
                </details>
                <details className={show.fold}>
                  <summary>{setup.studio.name}</summary>
                  <p>{setup.studio.text}</p>
                  <ul className={styles.builds}>
                    {STUDIO_BUILDS.map(build => (
                      <li key={build.name}>
                        <Out href={build.url}>{build.name}</Out>
                        {build.platform === platform && <span> {setup.studio.yours}</span>}
                      </li>
                    ))}
                  </ul>
                </details>
                <details className={show.fold}>
                  <summary>{setup.verify.name}</summary>
                  <p>{setup.verify.text}</p>
                  <CommandBlock lines={[COMMANDS.verify]} label={setup.verify.name} {...words} />
                  <p><Out href={RELEASE_PAGE}>{setup.allFiles}</Out></p>
                </details>
              </div>
            </div>

            <div className={show.update}>
              <h3>{setup.update.name}</h3>
              <p><CodeText>{setup.update.text}</CodeText></p>
              <CommandBlock lines={COMMANDS.update} label={setup.update.name} {...words} />
            </div>
          </section>

          <section className={show.section} aria-labelledby="limits">
            <div className={show.head}><h2 id="limits">{copy.limits.heading}</h2></div>
            <ul className={show.limits}>{copy.limits.items.map(item => <li key={item}><CodeText>{item}</CodeText></li>)}</ul>
          </section>

          <section className={show.section} aria-labelledby="faq">
            <div className={show.head}><h2 id="faq">{copy.faq.heading}</h2></div>
            <div>
              {copy.faq.items.map(item => (
                <details key={item.q} className={show.fold}>
                  <summary>{item.q}</summary>
                  <p><CodeText>{item.a}</CodeText></p>
                  {'link' in item && item.link && <p><Out href={`${REPOSITORY}/blob/main/docs/COMPARISON.md`}>{item.link}</Out></p>}
                </details>
              ))}
            </div>
          </section>

          <section className={show.section} aria-labelledby="support">
            <div className={show.head}><h2 id="support">{copy.support.heading}</h2></div>
            <div>
              <p className={show.prose}><CodeText>{copy.support.text}</CodeText></p>
              <p className={show.links}>
                <Out href={`${REPOSITORY}/issues`}>{copy.support.issue}</Out>
                <Out href={SPONSORS_URL}>{copy.support.sponsor}</Out>
                <Out href="https://registry.modelcontextprotocol.io/v0/servers?search=io.github.Rtur2003/fl-mcp">{copy.support.registry}</Out>
                <Out href="https://glama.ai/mcp/servers/@Rtur2003/FL-MCP">{copy.support.glama}</Out>
              </p>
              <p className={show.next}>{copy.support.next}: <Link className={show.link} href="/prompt-library">APEI</Link>. {copy.support.nextText}</p>
            </div>
          </section>
        </div>
      </div>
    </MainLayout>
  )
}

export default FlMcpPage
