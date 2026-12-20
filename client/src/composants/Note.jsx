import { formaterPoints, noteSur20 } from '../outils/note.js'

// La note d'une partie : « 12 / 20 », et dessous les points du barème « 6 / 10 pts »
export function Note({ obtenus, total, grande = false }) {
  if (total === undefined || total === null) return null
  const n = noteSur20(obtenus, total)
  return (
    <span className={`note${grande ? ' note-grande' : ''}`} aria-label={`Note : ${n === null ? '' : `${formaterPoints(n)} sur 20, `}${formaterPoints(obtenus)} points sur ${formaterPoints(total)}`}>
      {n !== null && <strong>{formaterPoints(n)}<small> / 20</small></strong>}
      <span className="note-points">{formaterPoints(obtenus)} / {formaterPoints(total)} pts</span>
    </span>
  )
}
