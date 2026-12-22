import React, { useRef, useState } from 'react'
import { ROWS, STEPS, TEMPO_RANGE, type Action, type Session } from './session'
import styles from '@/styles/pages/fl-mcp-stage.module.css'

export interface EditorCopy {
  editor: string
  editorHint: string
  step: string
  stepWaiting: string
  level: string
  tempo: string
  master: string
  rows: Record<(typeof ROWS)[number], string>
}

interface StepEditorProps {
  session: Session
  dispatch: (action: Action) => void
  copy: EditorCopy
  onFocusStep: (at: { row: number; step: number } | null) => void
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]))

/**
 * The console's pads, faders and tempo as ordinary controls. Phones show them
 * under the 3D console; on wide screens they appear when the keyboard reaches them.
 */
export const StepEditor: React.FC<StepEditorProps> = ({ session, dispatch, copy, onFocusStep }) => {
  const { live, staged } = session
  const [at, setAt] = useState({ row: 0, step: 0 })
  const pads = useRef<(HTMLButtonElement | null)[]>([])

  const move = (event: React.KeyboardEvent, row: number, step: number) => {
    const next = {
      ArrowRight: [row, (step + 1) % STEPS],
      ArrowLeft: [row, (step + STEPS - 1) % STEPS],
      ArrowDown: [(row + 1) % ROWS.length, step],
      ArrowUp: [(row + ROWS.length - 1) % ROWS.length, step],
      Home: [row, 0],
      End: [row, STEPS - 1],
    }[event.key]
    if (!next) {return}
    event.preventDefault()
    pads.current[next[0] * STEPS + next[1]]?.focus()
  }

  return (
    <div className={styles.editor} role="group" aria-label={copy.editor}>
      <p className={styles.editorHint} id="console-editor-hint">{copy.editorHint}</p>
      {ROWS.map((name, row) => (
        <div key={name} className={styles.track} data-row={name} role="group" aria-label={copy.rows[name]} aria-describedby="console-editor-hint">
          <span className={styles.trackName} aria-hidden="true">{copy.rows[name]}</span>
          <div className={styles.steps}>
            {live.steps[name].map((on, step) => {
              const waiting = Boolean(staged) && staged?.pattern.steps[name][step] !== on
              return (
                <button
                  key={step}
                  type="button"
                  ref={node => { pads.current[row * STEPS + step] = node }}
                  className={styles.pad}
                  aria-pressed={on}
                  aria-label={fill(copy.step, { row: copy.rows[name], step: step + 1 }) + (waiting ? `, ${copy.stepWaiting}` : '')}
                  data-waiting={waiting || undefined}
                  tabIndex={at.row === row && at.step === step ? 0 : -1}
                  onClick={() => dispatch({ type: 'toggle', row: name, step })}
                  onKeyDown={event => move(event, row, step)}
                  onFocus={event => {
                    setAt({ row, step })
                    onFocusStep(event.currentTarget.matches(':focus-visible') ? { row, step } : null)
                  }}
                  onBlur={() => onFocusStep(null)}
                />
              )
            })}
          </div>
        </div>
      ))}
      <div className={styles.sliders}>
        <label className={styles.slider}>
          <span>{copy.tempo}</span>
          <input type="range" min={TEMPO_RANGE[0]} max={TEMPO_RANGE[1]} value={live.tempo} aria-valuetext={`${live.tempo} BPM`} onChange={event => dispatch({ type: 'tempo', value: Number(event.target.value) })} />
          <span className={styles.sliderValue} aria-hidden="true">{live.tempo}</span>
        </label>
        {live.levels.map((level, strip) => {
          const name = strip < ROWS.length ? copy.rows[ROWS[strip]] : copy.master
          return (
            <label key={name} className={styles.slider}>
              <span>{fill(copy.level, { row: name })}</span>
              <input type="range" min={0} max={100} value={Math.round(level * 100)} onChange={event => dispatch({ type: 'level', strip, value: Number(event.target.value) / 100 })} />
              <span className={styles.sliderValue} aria-hidden="true">{Math.round(level * 100)}</span>
            </label>
          )
        })}
      </div>
    </div>
  )
}
