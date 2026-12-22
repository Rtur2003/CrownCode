import React, { useId, useState } from 'react'
import { CommandBlock } from '@/components/UI/CommandBlock'
import { useLanguage } from '@/context/LanguageContext'
import { findPrompts, promptUrl, PROMPT_GROUPS, PROMPTS, type PromptEntry, type PromptGroup } from '@/data/apei-prompts'
import show from '@/styles/components/showcase.module.css'
import styles from '@/styles/pages/apei.module.css'

interface FinderCopy {
  label: string
  placeholder: string
  command: string
  found: string
  one: string
  none: string
  all: string
  groups: Record<PromptGroup, string>
}

const SHOWN = 8

/** Finds a prompt for a task, and builds the `/apei:find-prompt` line for the same words. */
export const PromptFinder: React.FC<{ copy: FinderCopy; words: { copy: string; copied: string } }> = ({ copy, words }) => {
  const { language } = useLanguage()
  const [task, setTask] = useState('')
  const field = useId()
  const asked = task.trim() !== ''
  const found = asked ? findPrompts(task, language).slice(0, SHOWN) : []
  const said = found.length === 0 ? copy.none : found.length === 1 ? copy.one : copy.found.replace('{count}', String(found.length))

  const row = (entry: PromptEntry) => (
    <li key={entry.file}>
      <a className={styles.promptName} href={promptUrl(entry)} target="_blank" rel="noopener noreferrer">{entry.name}</a>
      <span>{entry[language]}</span>
    </li>
  )

  return (
    <div className={styles.finder}>
      <div className={styles.ask}>
        <label htmlFor={field}>{copy.label}</label>
        <input id={field} type="search" value={task} placeholder={copy.placeholder} autoComplete="off" enterKeyHint="search" onChange={event => setTask(event.target.value)} />
      </div>
      <div className={styles.command}>
        <p>{copy.command}</p>
        <CommandBlock lines={[`/apei:find-prompt ${task.trim() || copy.placeholder}`]} label={copy.command} {...words} />
      </div>
      <p className={styles.found} role="status">{asked ? said : ''}</p>
      {found.length > 0 && <ul className={styles.prompts}>{found.map(row)}</ul>}
      <div hidden={found.length > 0}>
        {PROMPT_GROUPS.map(group => {
          const entries = PROMPTS.filter(entry => entry.group === group)
          return (
            <details key={group} className={show.fold}>
              <summary><span>{copy.groups[group]} <small>{entries.length}</small></span></summary>
              <ul className={styles.prompts}>{entries.map(row)}</ul>
            </details>
          )
        })}
      </div>
    </div>
  )
}

export default PromptFinder
