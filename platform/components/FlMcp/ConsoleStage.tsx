// The top of the FL-MCP page: requests on one side, a 3D step sequencer in the
// middle, and the tool calls between them. Everything the model shows can also
// be done with the page's own buttons, so the stage works without WebGL.

import React, { useCallback, useEffect, useMemo, useReducer, useState, type CSSProperties } from 'react'
import dynamic from 'next/dynamic'
import { useReducedMotion } from 'motion/react'
import { Check, Download, Play, Square, Undo2, X } from 'lucide-react'
import { useLateMount } from '@/components/Scene3D/useLateMount'
import { useStageFrame } from '@/components/Scene3D/useStageFrame'
import { CodeText } from '@/components/UI/CodeText'
import { hasWebGL } from '@/components/UI/WebGLGuard'
import { useLanguage } from '@/context/LanguageContext'
import type { ConsoleLabels } from './ConsoleScene'
import { Groove } from './groove'
import { toMidi } from './midi'
import { INITIAL_SESSION, REQUEST_IDS, reduce, type RequestId, type Session } from './session'
import { StepEditor, type EditorCopy } from './StepEditor'
import show from '@/styles/components/showcase.module.css'
import styles from '@/styles/pages/fl-mcp-stage.module.css'

const ConsoleScene = dynamic(() => import('./ConsoleScene'), { ssr: false })

export interface ConsoleCopy extends EditorCopy {
  label: string
  posterAlt: string
  ask: string
  requests: Record<RequestId, string>
  calls: string
  status: Record<Session['last']['kind'], string>
  play: string
  stop: string
  draft: string
  apply: string
  discard: string
  rollback: string
  midi: string
  note: string
  live: string
  waiting: string
  playing: string
}

/** A call with its tool name set apart from the arguments. */
const Call: React.FC<{ text: string }> = ({ text }) => {
  const space = text.indexOf(' ')
  if (space < 0) {return <b>{text}</b>}
  return <><b>{text.slice(0, space)}</b>{text.slice(space)}</>
}

export const ConsoleStage: React.FC<{ copy: ConsoleCopy; children: React.ReactNode }> = ({ copy, children }) => {
  const { language } = useLanguage()
  const { worldRef, slotRef, rect, active, near } = useStageFrame()
  const reducedMotion = useReducedMotion() ?? false
  const late = useLateMount()
  const [session, dispatch] = useReducer(reduce, INITIAL_SESSION)
  const [playing, setPlaying] = useState(false)
  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)
  const [focus, setFocus] = useState<{ row: number; step: number } | null>(null)
  const { live, staged, checkpoints, last } = session

  const [groove] = useState(() => new Groove(INITIAL_SESSION.live))
  useEffect(() => groove.follow(live), [groove, live])
  useEffect(() => () => groove.dispose(), [groove])
  useEffect(() => setFlat(!hasWebGL()), [])

  const stop = useCallback(() => {
    groove.stop()
    setPlaying(false)
  }, [groove])
  const toggle = useCallback(() => {
    if (groove.playing) {
      stop()
      return
    }
    groove.start().then(() => setPlaying(groove.playing), () => setPlaying(false))
  }, [groove, stop])

  // The loop belongs to the stage: it ends when the stage is scrolled away or the tab is hidden.
  useEffect(() => { if (!near) {stop()} }, [near, stop])
  useEffect(() => {
    const hide = () => { if (document.hidden) {stop()} }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [stop])

  const saveMidi = () => {
    const url = URL.createObjectURL(new Blob([toMidi(live)], { type: 'audio/midi' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `fl-mcp-pattern-${live.tempo}bpm.mid`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const labels = useMemo<ConsoleLabels>(() => ({
    rows: copy.rows, master: copy.master, tempo: copy.tempo, draft: staged ? copy.discard : copy.draft,
    apply: copy.apply, rollback: copy.rollback, live: copy.live, waiting: copy.waiting, playing: copy.playing,
  }), [copy, staged])
  const onReady = useCallback(() => setReady(true), [])
  const onFail = useCallback(() => {
    setReady(false)
    setFlat(true)
  }, [])

  return (
    <div className={`${show.stage} ${styles.stage}`} data-ready={ready || undefined} data-flat={flat || undefined}>
      <div ref={worldRef} className={show.world} style={rect ? { '--reach': `${rect.y + rect.height * 1.4}px` } as CSSProperties : undefined} aria-hidden="true">
        {late && !flat && (
          <ConsoleScene
            session={session} dispatch={dispatch} groove={groove} playing={playing} onPlay={toggle} labels={labels}
            focus={focus} rect={rect} active={active} reducedMotion={reducedMotion} onReady={onReady} onFail={onFail}
          />
        )}
      </div>

      <div className={`${show.layout} ${styles.layout}`}>
        {children}

        <div ref={slotRef} className={`${show.slot} ${styles.slot}`}>
          <picture>
            <source media="(max-width: 700px)" srcSet={`/images/fl-mcp/console-${language}-small.webp`} />
            <img className={show.poster} src={`/images/fl-mcp/console-${language}.webp`} alt={copy.posterAlt} width={1600} height={769} fetchPriority="high" />
          </picture>
        </div>

        <section className={styles.desk} aria-label={copy.label}>
          <div>
            <p className={show.deskHead} id="console-ask">{copy.ask}</p>
            <ul className={styles.requests} aria-labelledby="console-ask">
              {REQUEST_IDS.map(id => (
                <li key={id}>
                  <button type="button" className={styles.request} aria-pressed={staged?.id === id} onClick={() => dispatch({ type: 'ask', id })}>
                    {copy.requests[id]}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className={show.deskHead} id="console-calls">{copy.calls}</p>
            <ol className={styles.callList} aria-labelledby="console-calls">
              {last.calls.map(call => <li key={call} title={call}><Call text={call} /></li>)}
            </ol>
          </div>

          <div className={styles.decide}>
            <p className={styles.status} data-kind={last.kind} role="status"><CodeText>{copy.status[last.kind]}</CodeText></p>
            <div className={styles.buttons}>
              <button type="button" className={styles.apply} aria-disabled={!staged} onClick={() => dispatch({ type: 'apply' })}><Check size={16} aria-hidden="true" />{copy.apply}</button>
              <button type="button" className={styles.key} aria-disabled={!staged} onClick={() => dispatch({ type: 'discard' })}><X size={16} aria-hidden="true" />{copy.discard}</button>
              <button type="button" className={styles.key} aria-disabled={checkpoints.length === 0} onClick={() => dispatch({ type: 'rollback' })}><Undo2 size={16} aria-hidden="true" />{copy.rollback}</button>
            </div>
            <div className={styles.buttons}>
              <button type="button" className={styles.key} onClick={toggle}>
                {playing ? <Square size={15} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}{playing ? copy.stop : copy.play}
              </button>
              <button type="button" className={styles.key} onClick={saveMidi}><Download size={16} aria-hidden="true" />{copy.midi}</button>
            </div>
          </div>

          <StepEditor session={session} dispatch={dispatch} copy={copy} onFocusStep={setFocus} />
          <p className={`${show.note} ${styles.note}`}>{copy.note}</p>
        </section>
      </div>
    </div>
  )
}

export default ConsoleStage
