import { formaterPoints, noteSur20 } from '../outils/note.js'
import { t } from '../outils/langue.js'

// La note d'une partie : « 12 / 20 », et dessous les points du barème « 6 / 10 pts »
export function Note({ obtenus, total, grande = false }) {
  if (total === undefined || total === null) return null
  const n = noteSur20(obtenus, total)
  return (
    <span className={`note${grande ? ' note-grande' : ''}`} aria-label={n === null
      ? t('Note : {obtenus} points sur {total}', { obtenus: formaterPoints(obtenus), total: formaterPoints(total) })
      : t('Note : {note} sur 20, {obtenus} points sur {total}', { note: formaterPoints(n), obtenus: formaterPoints(obtenus), total: formaterPoints(total) })}>
      {n !== null && <strong dir="ltr">{formaterPoints(n)}<small> / 20</small></strong>}
      <span className="note-points"><bdi dir="ltr">{formaterPoints(obtenus)} / {formaterPoints(total)}</bdi>{' '}{t('pts')}</span>
    </span>
  )
}
