import { useState } from 'react'
import { Icone } from './Icone.jsx'
import { BarreReussite } from './BarreReussite.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { ChampRecherche, Segments } from './BarreOutils.jsx'
import { exporterCsv, exporterExcel, exporterPdf } from '../outils/export.js'
import { formaterDateCourte, formaterDuree, pluriel } from '../outils/format.js'

const TRIS = [
  { cle: 'score', libelle: 'Score', valeur: (p) => p.score, sens: 'desc' },
  { cle: 'reussite', libelle: 'Réussite', valeur: (p) => (p.nombreQuestions ? p.bonnesReponses / p.nombreQuestions : 0), sens: 'desc' },
  { cle: 'duree', libelle: 'Durée', valeur: (p) => p.dureeSecondes, sens: 'asc' },
  { cle: 'date', libelle: 'Date', valeur: (p) => new Date(p.termineeLe).getTime(), sens: 'desc' },
  { cle: 'joueur', libelle: 'Nom', valeur: (p) => p.joueur, sens: 'asc' },
]

const FILTRES = [
  { cle: 'tous', libelle: 'Tous', garder: () => true },
  { cle: 'inscrits', libelle: 'Inscrits', garder: (p) => !p.invite },
  { cle: 'invites', libelle: 'Invités', garder: (p) => p.invite },
]

// La liste des joueurs qui ont passé un quiz, en cartes : on trie, on filtre, on exporte ce qu'on voit.
// action(partie) : un bouton en plus sur chaque carte (ex. retirer un score, côté admin)
export function ListeParties({ parties, titreQuiz, action, vide = 'Personne n’a encore terminé ce quiz.' }) {
  const [tri, setTri] = useState({ cle: 'score', sens: 'desc' })
  const [filtre, setFiltre] = useState('tous')
  const [recherche, setRecherche] = useState('')
  const [exportEnCours, setExportEnCours] = useState('')
  const [erreur, setErreur] = useState(null)

  const t = TRIS.find((x) => x.cle === tri.cle)
  const texte = recherche.trim().toLowerCase()
  const visibles = parties
    .filter(FILTRES.find((f) => f.cle === filtre).garder)
    .filter((p) => !texte || p.joueur.toLowerCase().includes(texte))
    .sort((a, b) => {
      const [x, y] = [t.valeur(a), t.valeur(b)]
      const ordre = typeof x === 'string' ? x.localeCompare(y, 'fr', { sensitivity: 'base' }) : x - y
      return tri.sens === 'asc' ? ordre : -ordre
    })

  function trierPar(x) {
    setTri(tri.cle === x.cle ? { cle: x.cle, sens: tri.sens === 'asc' ? 'desc' : 'asc' } : { cle: x.cle, sens: x.sens })
  }

  async function exporter(format) {
    setErreur(null)
    setExportEnCours(format)
    const ordre = `${t.libelle.toLowerCase()} (${tri.sens === 'asc' ? 'croissant' : 'décroissant'})`
    try {
      if (format === 'csv') exporterCsv(visibles, titreQuiz)
      if (format === 'excel') await exporterExcel(visibles, titreQuiz)
      if (format === 'pdf') await exporterPdf(visibles, titreQuiz, ordre)
    } catch {
      setErreur(new Error('L’export a échoué. Réessayez.'))
    } finally {
      setExportEnCours('')
    }
  }

  if (parties.length === 0) return <p className="vide">{vide}</p>

  return (
    <div className="liste-parties">
      <div className="barre-outils">
        <ChampRecherche valeur={recherche} changer={setRecherche} placeholder="Chercher un joueur" maxLength={30} />
        <Segments libelle="Afficher" valeur={filtre} changer={setFiltre}
          options={FILTRES.map((f) => ({ valeur: f.cle, libelle: f.libelle }))} />
        <div className="exports" role="group" aria-label="Exporter">
          <span>Exporter</span>
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={!!exportEnCours || !visibles.length} onClick={() => exporter('csv')}>
            <Icone nom="telecharger" taille={16} /> CSV
          </button>
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={!!exportEnCours || !visibles.length} onClick={() => exporter('excel')}>
            <Icone nom="excel" taille={16} /> {exportEnCours === 'excel' ? '…' : 'Excel'}
          </button>
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={!!exportEnCours || !visibles.length} onClick={() => exporter('pdf')}>
            <Icone nom="pdf" taille={16} /> {exportEnCours === 'pdf' ? '…' : 'PDF'}
          </button>
        </div>
      </div>

      <div className="barre-tri" role="group" aria-label="Trier par">
        <span>Trier par</span>
        {TRIS.map((x) => {
          const actif = x.cle === tri.cle
          return (
            <button key={x.cle} type="button" aria-pressed={actif} className={`puce-tri${actif ? ' actif' : ''}`} onClick={() => trierPar(x)}>
              {x.libelle}
              {actif && <Icone nom={tri.sens === 'asc' ? 'triMonte' : 'triDescend'} taille={14} />}
            </button>
          )
        })}
        <span className="liste-compte" aria-live="polite">{pluriel(visibles.length, 'joueur', 'joueurs')}</span>
      </div>

      <MessageErreur erreur={erreur} />

      {visibles.length === 0 ? <p className="vide">Aucun joueur ne correspond.</p> : (
        <ul className="cartes-joueurs">
          {visibles.map((p, i) => (
            <li key={p.id} className={`carte-joueur${p.retireeDuClassement ? ' inactif' : ''}`}>
              <div className="carte-joueur-haut">
                <span className="carte-joueur-numero">{i + 1}</span>
                <span className="carte-joueur-avatar">{p.joueur[0].toUpperCase()}</span>
                <div className="carte-joueur-nom">
                  <strong className={p.invite ? 'joueur-invite' : ''}>{p.joueur}</strong>
                  <small>{p.invite ? 'Invité' : 'Inscrit'}{p.retireeDuClassement && ' · hors classement'}</small>
                </div>
                <span className="carte-joueur-score">{p.score}<small>pts</small></span>
              </div>
              <BarreReussite bonnes={p.bonnesReponses} total={p.nombreQuestions} />
              <div className="carte-joueur-bas">
                <span><Icone nom="chrono" taille={15} /> {formaterDuree(p.dureeSecondes)}</span>
                <span>{formaterDateCourte(p.termineeLe)}</span>
              </div>
              {action && action(p) && <div className="carte-actions">{action(p)}</div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
