import { CHRONOS, libelleChrono } from '../outils/deroule.js'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

// Mode piloté : le chrono de chaque question, le même pour toutes (ou sans chrono)
export function ChoixChrono({ valeur, changer, desactive = false, compact = false }) {
  return (
    <label className={`choix-chrono${compact ? ' compact' : ''}`}>
      <Icone nom="chrono" taille={16} />
      <span>{compact ? t('Chrono') : t('Chrono de chaque question')}</span>
      <select value={valeur === null ? '' : String(valeur)} disabled={desactive}
        onChange={(e) => changer(e.target.value === '' ? null : Number(e.target.value))}>
        {CHRONOS.map((c) => <option key={c ?? 'sans'} value={c === null ? '' : c}>{libelleChrono(c)}</option>)}
      </select>
    </label>
  )
}
