import React, { useRef, useState } from 'react'
import { CodeText } from '@/components/UI/CodeText'
import { RECORDING } from '@/data/fl-mcp-release'
import styles from '@/styles/pages/fl-mcp-stage.module.css'

interface RecordingProps {
  label: string
  chapters: { name: string; text: string }[]
}

const chapterAt = (seconds: number) => RECORDING.chapters.filter(start => start <= seconds + 0.05).length - 1

/** The screen recording from the FL-MCP repository, with its five steps as buttons beside it. */
export const Recording: React.FC<RecordingProps> = ({ label, chapters }) => {
  const video = useRef<HTMLVideoElement>(null)
  const [current, setCurrent] = useState(-1)

  const open = (index: number) => {
    const element = video.current
    if (!element) {return}
    element.currentTime = RECORDING.chapters[index]
    setCurrent(index)
    element.play().catch(() => undefined)
  }

  return (
    <div className={styles.recording}>
      <video
        ref={video}
        className={styles.video}
        width={RECORDING.width}
        height={RECORDING.height}
        poster={RECORDING.poster}
        preload="none"
        controls
        muted
        playsInline
        aria-label={label}
        onTimeUpdate={event => setCurrent(chapterAt(event.currentTarget.currentTime))}
      >
        <source src={RECORDING.webm} type="video/webm" />
        <source src={RECORDING.mp4} type="video/mp4" />
      </video>
      <ol className={styles.chapters}>
        {chapters.map((chapter, index) => (
          <li key={chapter.name}>
            <button type="button" className={styles.chapter} aria-current={current === index ? 'step' : undefined} onClick={() => open(index)}>
              <strong>{chapter.name}</strong>
              <span><CodeText>{chapter.text}</CodeText></span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

export default Recording
