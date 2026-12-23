import React from 'react'
import show from '@/styles/components/showcase.module.css'

/** A sentence with `{version}` in it. The text face has old-style figures, which make a version number hard to read. */
export const Versioned: React.FC<{ text: string; version: string }> = ({ text, version }) => {
  const [before, after] = text.split('{version}')
  return <>{before}<span className={show.version}>{version}</span>{after}</>
}

/** A link that leaves the site. */
export const Out: React.FC<{ href: string; className?: string; children: React.ReactNode }> = ({ href, className = show.link, children }) => (
  <a className={className} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
)
