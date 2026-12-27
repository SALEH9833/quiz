import { useState } from 'react'
import { Icone } from './Icone.jsx'
import { LOCALE, t } from '../outils/langue.js'

// Un tableau dont on trie les colonnes en cliquant sur leur titre (1er clic : décroissant pour les nombres)
// colonnes : [{ cle, titre, valeur?(ligne) → pour trier, rendu?(ligne) → pour afficher, nombre?, triable? }]
export function TableTriable({ colonnes, lignes, cleLigne = (l) => l.id, triInitial, classeLigne, vide = t('Aucune ligne.') }) {
  const [tri, setTri] = useState(triInitial ?? { cle: colonnes[0].cle, sens: 'asc' })

  const colonneTri = colonnes.find((c) => c.cle === tri.cle)
  const valeur = (ligne) => (colonneTri.valeur ? colonneTri.valeur(ligne) : ligne[colonneTri.cle])
  const triees = [...lignes].sort((a, b) => {
    const [x, y] = [valeur(a), valeur(b)]
    const ordre = typeof x === 'string' ? x.localeCompare(y, LOCALE, { sensitivity: 'base' }) : (x ?? 0) - (y ?? 0)
    return tri.sens === 'asc' ? ordre : -ordre
  })

  function trierPar(colonne) {
    if (tri.cle === colonne.cle) setTri({ cle: colonne.cle, sens: tri.sens === 'asc' ? 'desc' : 'asc' })
    else setTri({ cle: colonne.cle, sens: colonne.nombre ? 'desc' : 'asc' })
  }

  if (lignes.length === 0) return <p className="vide">{vide}</p>

  return (
    <div className="defilement carte-tableau">
      <table className="tableau tableau-triable">
        <thead>
          <tr>
            {colonnes.map((c) => {
              const actif = tri.cle === c.cle
              return (
                <th key={c.cle} scope="col" className={c.nombre ? 'nombre' : ''}
                  aria-sort={actif ? (tri.sens === 'asc' ? 'ascending' : 'descending') : undefined}>
                  {c.triable === false ? c.titre : (
                    <button type="button" className={`tri${actif ? ' tri-actif' : ''}`} onClick={() => trierPar(c)}>
                      {c.titre}
                      <span className="tri-fleche" aria-hidden="true">
                        {actif ? (tri.sens === 'asc' ? '↑' : '↓') : <Icone nom="tri" taille={13} />}
                      </span>
                    </button>
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {triees.map((l, i) => (
            <tr key={cleLigne(l)} className={classeLigne?.(l) ?? ''}>
              {colonnes.map((c) => (
                <td key={c.cle} className={c.nombre ? 'nombre' : ''}>{c.rendu ? c.rendu(l, i) : l[c.cle]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
