import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

// Les outils communs des listes de l'espace : un champ de recherche et un choix en segments

export function ChampRecherche({ valeur, changer, placeholder, maxLength = 100 }) {
  return (
    <label className="champ-recherche">
      <Icone nom="recherche" taille={18} />
      <input type="search" placeholder={placeholder} aria-label={placeholder} maxLength={maxLength}
        value={valeur} onChange={(e) => changer(e.target.value)} />
    </label>
  )
}

export function Segments({ options, valeur, changer, libelle }) {
  return (
    <div className="segments" role="group" aria-label={libelle}>
      {options.map((o) => (
        <button key={o.valeur} type="button" aria-pressed={valeur === o.valeur} className={valeur === o.valeur ? 'actif' : ''}
          onClick={() => changer(o.valeur)}>
          {o.libelle}{o.nombre !== undefined && <span className="segments-nombre">{o.nombre}</span>}
        </button>
      ))}
    </div>
  )
}

// La barre « Trier par » : un clic choisit le critère, un second clic inverse le sens
// tris : [{ cle, libelle, sens }] (sens = celui du premier clic)
export function BarreTri({ tris, tri, changer, compte }) {
  function choisir(x) {
    changer(tri.cle === x.cle ? { cle: x.cle, sens: tri.sens === 'asc' ? 'desc' : 'asc' } : { cle: x.cle, sens: x.sens })
  }
  return (
    <div className="barre-tri" role="group" aria-label={t('Trier par')}>
      <span>{t('Trier par')}</span>
      {tris.map((x) => {
        const actif = x.cle === tri.cle
        return (
          <button key={x.cle} type="button" aria-pressed={actif} className={`puce-tri${actif ? ' actif' : ''}`} onClick={() => choisir(x)}>
            {x.libelle}
            {actif && <Icone nom={tri.sens === 'asc' ? 'triMonte' : 'triDescend'} taille={14} />}
          </button>
        )
      })}
      {compte && <span className="liste-compte" aria-live="polite">{compte}</span>}
    </div>
  )
}
