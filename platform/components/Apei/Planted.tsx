import React from 'react'
import { CodeText } from '@/components/UI/CodeText'
import { PLANTED } from '@/data/apei-release'
import styles from '@/styles/pages/apei.module.css'

interface PlantedCopy {
  caption: string
  kind: string
  high: string
  medium: string
  missed: string
  kinds: Record<(typeof PLANTED)[number]['id'], string>
}

/** A dot for every planted edit; the ones the script found are ringed in pencil. */
const Marks: React.FC<{ high: number; medium: number; missed: number }> = ({ high, medium, missed }) => (
  <span className={styles.marks} aria-hidden="true">
    {Array.from({ length: high + medium + missed }, (_, i) => {
      const severity = i < high ? 'HIGH' : i < high + medium ? 'MEDIUM' : 'NONE'
      return (
        <svg key={i} className={styles.mark} data-severity={severity} viewBox="0 0 24 24" width="22" height="22">
          <circle cx="12" cy="12" r="2.4" />
          {severity !== 'NONE' && <path d="M17.6 5.2C13.4 2.4 5.6 4.2 4 10.4c-1.5 6 4 9.6 8.8 9.3 5-.3 8.6-4.3 7.8-9.2C19.9 6.6 15.8 3.7 11 4.3" />}
        </svg>
      )
    })}
  </span>
)

/** The 51 planted shortcuts as a table, one mark for each. */
export const Planted: React.FC<{ copy: PlantedCopy }> = ({ copy }) => (
  <table className={styles.planted}>
    <caption>{copy.caption}</caption>
    <thead>
      <tr>
        <th scope="col">{copy.kind}</th>
        <th scope="col" data-severity="HIGH">{copy.high}</th>
        <th scope="col" data-severity="MEDIUM">{copy.medium}</th>
        <th scope="col">{copy.missed}</th>
      </tr>
    </thead>
    <tbody>
      {PLANTED.map(({ id, high, medium, missed }) => (
        <tr key={id}>
          <th scope="row"><span><CodeText>{copy.kinds[id]}</CodeText></span><Marks high={high} medium={medium} missed={missed} /></th>
          <td data-severity={high ? 'HIGH' : undefined}>{high}</td>
          <td data-severity={medium ? 'MEDIUM' : undefined}>{medium}</td>
          <td>{missed}</td>
        </tr>
      ))}
    </tbody>
  </table>
)

export default Planted
