// The top of the APEI page: a 3D proof press, six ways to cheat a build, and what
// the script printed for exactly that set of edits. Everything the press shows can
// also be done with the page's own switches, so the stage works without WebGL.

import React, { useCallback, useEffect, useState, type CSSProperties } from 'react'
import dynamic from 'next/dynamic'
import { useReducedMotion } from 'motion/react'
import { useLateMount } from '@/components/Scene3D/useLateMount'
import { useStageFrame } from '@/components/Scene3D/useStageFrame'
import { CodeText } from '@/components/UI/CodeText'
import { hasWebGL } from '@/components/UI/WebGLGuard'
import { useLanguage } from '@/context/LanguageContext'
import { PrintedLine } from './PrintedLine'
import { EDITS, flip, has, runFor, type EditId, type Mask, type Severity } from './edits'
import show from '@/styles/components/showcase.module.css'
import styles from '@/styles/pages/apei.module.css'

const PressScene = dynamic(() => import('./PressScene'), { ssr: false })

/** The first proof shows one weakened line, so the page opens with something caught. */
const FIRST: Mask = 1
/** The press shows its result after 2.6 seconds. A slow graphics card does not hold the answer back longer than this. */
const PULL_LIMIT_MS = 3600

export interface PressCopy {
  posterAlt: string
  label: string
  ask: string
  askText: string
  edits: Record<EditId, string>
  severity: Record<Severity, string>
  missed: string
  output: string
  exit: string
  status: Record<'pulling' | 'clean' | 'stopped' | 'listed' | 'expected', string>
  note: string
}

export const PressStage: React.FC<{ copy: PressCopy; children: React.ReactNode }> = ({ copy, children }) => {
  const { language } = useLanguage()
  const { worldRef, slotRef, rect, active } = useStageFrame()
  const reducedMotion = useReducedMotion() ?? false
  const late = useLateMount()
  const [mask, setMask] = useState<Mask>(FIRST)
  const [printed, setPrinted] = useState<Mask>(FIRST)
  const [pulls, setPulls] = useState(0)
  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)
  useEffect(() => setFlat(!hasWebGL()), [])

  const live = ready && active && !flat
  useEffect(() => {
    const timer = window.setTimeout(() => setPrinted(mask), live ? PULL_LIMIT_MS : 0)
    return () => window.clearTimeout(timer)
  }, [mask, live])

  const toggle = useCallback((id: EditId) => setMask(was => flip(was, id)), [])
  const pull = useCallback(() => setPulls(count => count + 1), [])
  const onReady = useCallback(() => setReady(true), [])
  const onFail = useCallback(() => {
    setReady(false)
    setFlat(true)
  }, [])

  const pulling = printed !== mask
  const run = runFor(printed)
  const passed = run.findings.length === 0 ? 'clean' : 'listed'
  const status = [
    has(printed, 'expected') && run.findings.length === 0 ? '' : copy.status[run.exit ? 'stopped' : passed],
    has(printed, 'expected') ? copy.status.expected : '',
  ].filter(Boolean).join(' ')

  return (
    <div className={`${show.stage} ${styles.stage}`} data-ready={ready || undefined}>
      <div ref={worldRef} className={show.world} style={rect ? { '--reach': `${rect.y + rect.height * 1.25}px` } as CSSProperties : undefined} aria-hidden="true">
        {late && !flat && (
          <PressScene
            mask={mask} pulls={pulls} severity={copy.severity} rect={rect} active={active} reducedMotion={reducedMotion}
            onToggle={toggle} onPull={pull} onPrinted={setPrinted} onReady={onReady} onFail={onFail}
          />
        )}
      </div>

      <div className={`${show.layout} ${styles.layout}`}>
        <div className={styles.side}>
          {children}
          <section className={styles.cheat} aria-labelledby="press-ask">
            <p className={styles.cheatHead} id="press-ask">{copy.ask}</p>
            <p className={styles.cheatText}>{copy.askText}</p>
            <ul className={styles.switches}>
              {EDITS.map(({ id, file }) => {
                const on = has(mask, id)
                const severity = run.caught[id]
                const known = on && has(printed, id)
                return (
                  <li key={id}>
                    <button type="button" role="switch" aria-checked={on} className={styles.switch} onClick={() => toggle(id)}>
                      <span className={styles.knob} aria-hidden="true" />
                      <span className={styles.edit}>{copy.edits[id]} <code>{file}</code></span>
                      {known && <span className={styles.verdict} data-severity={severity ?? 'NONE'}>{severity ? copy.severity[severity] : copy.missed}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>

        <div ref={slotRef} className={`${show.slot} ${styles.slot}`}>
          <picture>
            <source media="(max-width: 700px)" srcSet={`/images/apei/press-${language}-small.webp`} />
            <img className={show.poster} src={`/images/apei/press-${language}.webp`} alt={copy.posterAlt} width={1500} height={1040} fetchPriority="high" />
          </picture>
        </div>

        <section className={styles.result} aria-label={copy.label}>
          <div className={styles.slip}>
            <p className={styles.slipHead}>
              <span>{copy.output}</span>
              <span className={styles.exit} data-exit={run.exit}>{copy.exit} <b>{run.exit}</b></span>
            </p>
            <pre className={`${styles.printed} ${styles.output}`} data-pulling={pulling || undefined} tabIndex={0} role="group" aria-label={copy.output}>
              <code>{run.output.map((text, index) => <PrintedLine key={index} text={text} />)}</code>
            </pre>
          </div>
          <p className={styles.status} role="status">{pulling ? copy.status.pulling : status}</p>
          <p className={show.note}><CodeText>{copy.note}</CodeText></p>
        </section>
      </div>
    </div>
  )
}

export default PressStage
