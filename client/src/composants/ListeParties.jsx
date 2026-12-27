import { useState } from 'react'
import { Icone } from './Icone.jsx'
import { BarreReussite } from './BarreReussite.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { BarreTri, ChampRecherche, Segments } from './BarreOutils.jsx'
import { EtatVide } from './EtatVide.jsx'
import { trier } from '../outils/tri.js'
import { exporterCsv, exporterExcel, exporterPdf } from '../outils/export.js'
import { formaterDateCourte, formaterDuree, pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'

const TRIS = [
  { cle: 'score', libelle: t('Score'), valeur: (p) => p.score, sens: 'desc' },
  { cle: 'reussite', libelle: t('Réussite'), valeur: (p) => (p.nombreQuestions ? p.bonnesReponses / p.nombreQuestions : 0), sens: 'desc' },
  { cle: 'duree', libelle: t('Durée'), valeur: (p) => p.dureeSecondes, sens: 'asc' },
  { cle: 'date', libelle: t('Date'), valeur: (p) => new Date(p.termineeLe).getTime(), sens: 'desc' },
  { cle: 'joueur', libelle: t('Nom'), valeur: (p) => p.joueur, sens: 'asc' },
]

const FILTRES = [
  { cle: 'tous', libelle: t('Tous'), garder: () => true },
  { cle: 'inscrits', libelle: t('Inscrits'), garder: (p) => !p.invite },
  { cle: 'invites', libelle: t('Invités'), garder: (p) => p.invite },
]

// La liste des joueurs qui ont passé un quiz, en cartes : on trie, on filtre, on exporte ce qu'on voit.
// action(partie) : un bouton en plus sur chaque carte (ex. retirer un score, côté admin)
export function ListeParties({ parties, titreQuiz, action, vide = t('Personne n’a encore terminé ce quiz.') }) {
  const [tri, setTri] = useState({ cle: 'score', sens: 'desc' })
  const [filtre, setFiltre] = useState('tous')
  const [recherche, setRecherche] = useState('')
  const [exportEnCours, setExportEnCours] = useState('')
  const [erreur, setErreur] = useState(null)

  const tx = TRIS.find((x) => x.cle === tri.cle)
  const texte = recherche.trim().toLowerCase()
  const visibles = trier(
    parties.filter(FILTRES.find((f) => f.cle === filtre).garder).filter((p) => !texte || p.joueur.toLowerCase().includes(texte)),
    TRIS, tri,
  )

  async function exporter(format) {
    setErreur(null)
    setExportEnCours(format)
    const ordre = `${tx.libelle.toLowerCase()} (${tri.sens === 'asc' ? 'croissant' : 'décroissant'})`
    try {
      if (format === 'csv') exporterCsv(visibles, titreQuiz)
      if (format === 'excel') await exporterExcel(visibles, titreQuiz)
      if (format === 'pdf') await exporterPdf(visibles, titreQuiz, ordre)
    } catch {
      setErreur(new Error(t('L’export a échoué. Réessayez.')))
    } finally {
      setExportEnCours('')
    }
  }

  if (parties.length === 0) return <EtatVide icone="utilisateurs" titre={t('Aucun joueur pour l’instant')} texte={vide} />

  return (
    <div className="liste-parties">
      <div className="barre-outils">
        <ChampRecherche valeur={recherche} changer={setRecherche} placeholder={t('Chercher un joueur')} maxLength={30} />
        <Segments libelle={t('Afficher')} valeur={filtre} changer={setFiltre}
          options={FILTRES.map((f) => ({ valeur: f.cle, libelle: f.libelle }))} />
        <div className="exports" role="group" aria-label={t('Exporter')}>
          <span>{t('Exporter')}</span>
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={!!exportEnCours || !visibles.length} onClick={() => exporter('csv')}>
            <Icone nom="telecharger" taille={16} />{' '}{t('CSV')}
          </button>
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={!!exportEnCours || !visibles.length} onClick={() => exporter('excel')}>
            <Icone nom="excel" taille={16} /> {exportEnCours === 'excel' ? '…' : t('Excel')}
          </button>
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={!!exportEnCours || !visibles.length} onClick={() => exporter('pdf')}>
            <Icone nom="pdf" taille={16} /> {exportEnCours === 'pdf' ? '…' : t('PDF')}
          </button>
        </div>
      </div>

      <BarreTri tris={TRIS} tri={tri} changer={setTri} compte={pluriel(visibles.length, 'joueur', 'joueurs')} />

      <MessageErreur erreur={erreur} />

      {visibles.length === 0 ? <EtatVide icone="recherche" titre={t('Aucun joueur ne correspond')} texte={t('Modifiez la recherche ou le filtre.')} /> : (
        <ul className="cartes-joueurs">
          {visibles.map((p, i) => (
            <li key={p.id} className={`carte-joueur${p.retireeDuClassement ? ' inactif' : ''}`}>
              <div className="carte-joueur-haut">
                <span className="carte-joueur-numero">{i + 1}</span>
                <span className="carte-joueur-avatar">{p.joueur[0].toUpperCase()}</span>
                <div className="carte-joueur-nom">
                  <strong className={p.invite ? 'joueur-invite' : ''}>{p.joueur}</strong>
                  <small>{p.invite ? t('Invité') : t('Inscrit')}{p.retireeDuClassement && t(' · hors classement')}</small>
                </div>
                <span className="carte-joueur-score">{p.score}<small>{t('pts')}</small></span>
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
