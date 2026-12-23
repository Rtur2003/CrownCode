// APEI for Claude Code: a 3D proof press that shows what the checks find in a
// cheated commit, then the measurements, the skills, the setup and the prompt
// library. Release facts come from data/apei-release.ts, words from the locale files.

import React from 'react'
import type { NextPage } from 'next'
import Link from 'next/link'
import { MainLayout } from '@/components/Layout/MainLayout'
import { Planted } from '@/components/Apei/Planted'
import { PressStage } from '@/components/Apei/PressStage'
import { PrintedLine } from '@/components/Apei/PrintedLine'
import { PromptFinder } from '@/components/Apei/PromptFinder'
import { CodeText } from '@/components/UI/CodeText'
import { CommandBlock } from '@/components/UI/CommandBlock'
import { SPONSORS_URL } from '@/config/site'
import { useLanguage } from '@/context/LanguageContext'
import {
  AGENT_IDS, agentUrl, CHANGELOG_URL, COMMANDS, EVIDENCE_IDS, fileUrl, GUARD, MAINTENANCE_IDS, OUTPUTS, REPOSITORY, skillUrl, VERSION, WORKFLOW, WORKFLOW_IDS,
} from '@/data/apei-release'
import show from '@/styles/components/showcase.module.css'
import styles from '@/styles/pages/apei.module.css'

const VERDICTS = ['deny', 'ask', 'allow'] as const

const Versioned: React.FC<{ text: string }> = ({ text }) => {
  const [before, after] = text.split('{version}')
  return <>{before}<span className={show.version}>{VERSION}</span>{after}</>
}

const Out: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a className={show.link} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
)

const Output: React.FC<{ text: string; label: string }> = ({ text, label }) => (
  <pre className={styles.printed} role="group" aria-label={label}>
    <code>{text.split('\n').map(line => <PrintedLine key={line} text={line} />)}</code>
  </pre>
)

const ApeiPage: NextPage = () => {
  const { t, language } = useLanguage()
  const copy = t.apeiPage
  const { setup, skills } = copy
  const words = { copy: setup.copy, copied: setup.copied }
  const groups = [
    { name: skills.workflow, ids: WORKFLOW_IDS, url: skillUrl },
    { name: skills.maintenance, ids: MAINTENANCE_IDS, url: skillUrl },
    { name: skills.agents, ids: AGENT_IDS, url: agentUrl },
  ]

  return (
    <MainLayout title={copy.meta.title} description={copy.meta.description} image={language === 'en' ? '/og/prompt-library-en.jpg' : '/og/prompt-library.jpg'}>
      <div className={`${show.page} ${styles.theme}`}>
        <PressStage copy={copy.stage}>
          <header>
            <h1 className={show.title}>APEI <span className={show.titleLine}>{copy.stage.line}</span></h1>
            <div className={show.pitch}>
              <p className={show.lead}>{copy.stage.lead}</p>
              <p className={show.starts}>
                <a className={show.primary} href="#setup">{copy.stage.setup}</a>
                <Out href={REPOSITORY}>{copy.stage.source}</Out>
              </p>
              <p className={show.facts}><Versioned text={copy.stage.facts} /></p>
            </div>
          </header>
        </PressStage>

        <div className={show.sheet}>
          <section aria-labelledby="measured">
            <div className={show.section}>
              <div className={show.head}>
                <h2 id="measured">{copy.measured.heading}</h2>
                <p>{copy.measured.text}</p>
                <p><Out href={`${skillUrl('diff-integrity')}#measured`}>{copy.measured.link}</Out></p>
              </div>
              <Planted copy={copy.measured} />
            </div>
            <dl className={`${show.terms} ${styles.plain}`}>
              {copy.measured.facts.map(fact => <div key={fact.name}><dt>{fact.name}</dt><dd>{fact.text}</dd></div>)}
            </dl>
          </section>

          <section aria-labelledby="evidence">
            <div className={show.head}>
              <h2 id="evidence">{copy.evidence.heading}</h2>
              <p><CodeText>{copy.evidence.text}</CodeText></p>
            </div>
            <ul className={styles.questions}>
              {EVIDENCE_IDS.map(id => {
                const output = OUTPUTS[id]
                return (
                  <li key={id}>
                    <div>
                      <h3>{copy.evidence.items[id].q}</h3>
                      <p><Out href={skillUrl(id)}>{id}</Out></p>
                    </div>
                    <div className={styles.answer}>
                      <p><CodeText>{copy.evidence.items[id].a}</CodeText></p>
                      {output && <><Output text={output} label={id} /><p className={styles.example}>{copy.evidence.example}</p></>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className={styles.guard} aria-labelledby="guard">
            <h2 id="guard">{copy.guard.heading}</h2>
            <p><CodeText>{copy.guard.text}</CodeText></p>
            <div className={styles.verdicts}>
              {VERDICTS.map(verdict => (
                <div key={verdict}>
                  <h3>{copy.guard[verdict]}</h3>
                  <ul>{GUARD[verdict].map(command => <li key={command}>{command}</li>)}</ul>
                </div>
              ))}
            </div>
            <dl className={`${show.terms} ${styles.more}`}>
              {copy.guard.more.map(item => <div key={item.name}><dt>{item.name}</dt><dd>{item.text}</dd></div>)}
            </dl>
            <p>{copy.guard.limit} <Out href={fileUrl('SECURITY.md')}>{copy.guard.limitLink}</Out></p>
          </section>

          <section className={show.section} aria-labelledby="skills">
            <div className={show.head}>
              <h2 id="skills">{skills.heading}</h2>
              <p>{skills.text}</p>
            </div>
            <div className={show.tools}>
              {groups.map(group => (
                <div key={group.name} className={show.toolGroup}>
                  <h3>{group.name}</h3>
                  <dl>
                    {group.ids.map(id => <div key={id}><dt><Out href={group.url(id)}>{id}</Out></dt><dd>{skills.items[id]}</dd></div>)}
                  </dl>
                </div>
              ))}
            </div>
          </section>

          <section id="setup" aria-labelledby="setup-heading">
            <div className={show.head}>
              <h2 id="setup-heading">{setup.heading}</h2>
              <p>{setup.needs}</p>
            </div>
            <ul className={styles.ways}>
              <li>
                <div><h3>{setup.claude.name}</h3><p>{setup.claude.text}</p></div>
                <CommandBlock lines={COMMANDS.install} label={setup.claude.name} {...words} />
              </li>
              <li>
                <div><h3>{setup.older.name}</h3><p>{setup.older.text}</p></div>
                <CommandBlock lines={COMMANDS.olderClaude} label={setup.older.name} {...words} />
              </li>
              <li>
                <div><h3>{setup.ci.name}</h3><p><CodeText>{setup.ci.text}</CodeText></p></div>
                <div>
                  <CommandBlock lines={WORKFLOW.split('\n')} label={setup.ci.name} {...words} />
                  <p className={styles.aside}>{setup.ci.allow}</p>
                  <CommandBlock lines={COMMANDS.allow} label={setup.ci.allow} {...words} />
                </div>
              </li>
              <li>
                <div><h3>{setup.others.name}</h3></div>
                <p><CodeText>{setup.others.text}</CodeText> <Out href={fileUrl('.agents/skills/README.md')}>{setup.others.link}</Out></p>
              </li>
            </ul>
            <div className={show.update}>
              <h3>{setup.update.name}</h3>
              <p><CodeText>{setup.update.text}</CodeText></p>
              <div>
                <CommandBlock lines={COMMANDS.fromVersion2} label={setup.update.name} {...words} />
                <p className={show.links}><Out href={CHANGELOG_URL}>{setup.update.link}</Out></p>
              </div>
            </div>
          </section>

          <section className={show.section} aria-labelledby="prompts">
            <div className={show.head}>
              <h2 id="prompts">{copy.finder.heading}</h2>
              <p>{copy.finder.text}</p>
            </div>
            <PromptFinder copy={copy.finder} words={words} />
          </section>

          <section className={show.section} aria-labelledby="limits">
            <div className={show.head}><h2 id="limits">{copy.limits.heading}</h2></div>
            <ul className={show.limits}>{copy.limits.items.map(item => <li key={item}>{item}</li>)}</ul>
          </section>

          <section className={show.section} aria-labelledby="faq">
            <div className={show.head}><h2 id="faq">{copy.faq.heading}</h2></div>
            <div>
              {copy.faq.items.map(item => (
                <details key={item.q} className={show.fold}>
                  <summary>{item.q}</summary>
                  <p><CodeText>{item.a}</CodeText></p>
                  {'link' in item && item.link && <p><Out href={`${fileUrl('README.md')}#how-it-compares`}>{item.link}</Out></p>}
                </details>
              ))}
            </div>
          </section>

          <section className={show.section} aria-labelledby="support">
            <div className={show.head}><h2 id="support">{copy.support.heading}</h2></div>
            <div>
              <p className={show.prose}>{copy.support.text}</p>
              <p className={show.links}>
                <Out href={`${REPOSITORY}/issues`}>{copy.support.issue}</Out>
                <Out href={SPONSORS_URL}>{copy.support.sponsor}</Out>
                <Out href={CHANGELOG_URL}>{copy.support.changelog}</Out>
              </p>
              <p className={show.next}>{copy.support.next}: <Link className={show.link} href="/fl-mcp">FL-MCP</Link>. {copy.support.nextText}</p>
            </div>
          </section>
        </div>
      </div>
    </MainLayout>
  )
}

export default ApeiPage
