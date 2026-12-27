import { useSecondesRestantes } from '../hooks/useSecondesRestantes.js'
import { formaterDuree } from '../outils/format.js'
import { t } from '../outils/langue.js'

export function Chrono({ fin, total }) {
  const secondes = Math.min(total, useSecondesRestantes(fin))
  const urgent = secondes <= 5
  return (
    <div className={`chrono${urgent ? ' chrono-urgent' : ''}`}>
      <div
        className="chrono-barre"
        role="progressbar"
        aria-label={t('Temps restant')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={secondes}
      >
        <div className="chrono-remplissage" style={{ width: `${(secondes / total) * 100}%` }} />
      </div>
      <span className="chrono-texte" aria-live={urgent ? 'polite' : 'off'}>{formaterDuree(secondes)}</span>
    </div>
  )
}
