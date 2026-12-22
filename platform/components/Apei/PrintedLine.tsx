import React from 'react'
import styles from '@/styles/pages/apei.module.css'

/** One line a script printed. A long line wraps under itself, with the severity still easy to scan. */
export const PrintedLine: React.FC<{ text: string }> = ({ text }) => {
  const severity = /^(HIGH|MEDIUM)(?=\s)/.exec(text)?.[0]
  return (
    <span className={styles.line} data-quoted={severity ? undefined : true}>
      {severity ? <><b data-severity={severity}>{severity}</b>{text.slice(severity.length)}</> : text}
    </span>
  )
}

export default PrintedLine
