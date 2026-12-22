import React, { type CSSProperties } from 'react'
import { Check, Copy } from 'lucide-react'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'
import styles from '@/styles/components/command-block.module.css'

interface CommandBlockProps {
  /** One line per command, shown and copied exactly as written. */
  lines: readonly string[]
  /** What the lines do, for the copy button's accessible name. */
  label: string
  copy: string
  copied: string
}

/**
 * Commands to paste into a terminal, with one button that copies them all.
 * On a phone a long line wraps under itself, and short words stay whole.
 */
export const CommandBlock: React.FC<CommandBlockProps> = ({ lines, label, copy, copied }) => {
  const { copied: done, copyToClipboard } = useCopyToClipboard()
  return (
    <div className={styles.block}>
      <pre className={styles.code} tabIndex={0} role="group" aria-label={label}>
        <code>
          {lines.map((line, index) => (
            <span key={index} className={styles.line} style={{ '--indent': `${line.search(/\S/) + 2}ch` } as CSSProperties}>
              {line.split(/( +)/).map((word, at) => (word.length > 24 || !word.trim() ? word : <span key={at} className={styles.word}>{word}</span>))}
            </span>
          ))}
        </code>
      </pre>
      <button type="button" className={styles.copy} onClick={() => copyToClipboard(lines.join('\n'), false)} aria-label={`${copy}: ${label}`}>
        {done ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        <span aria-live="polite">{done ? copied : copy}</span>
      </button>
    </div>
  )
}

export default CommandBlock
