import { Link, useSearchParams } from 'react-router'
import { parametres } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { EtatVide } from '../../composants/EtatVide.jsx'

const FILTRES = [
  { valeur: 'SOUMIS', libelle: 'À valider' },
  { valeur: 'PUBLIE', libelle: 'Publiés' },
  { valeur: 'REFUSE', libelle: 'Refusés' },
  { valeur: 'BROUILLON', libelle: 'Brouillons' },
  { valeur: 'ARCHIVE', libelle: 'Archivés' },
  { valeur: 'TOUS', libelle: 'Tous' },
]

// BF-A01, BF-A02 : par défaut, les quiz à valider
export function AdminQuiz() {
  const [url, setUrl] = useSearchParams()
  const statut = url.get('statut') ?? 'SOUMIS'
  const { donnees, erreur, chargement, recharger } = useApi(`/admin/quiz${parametres({ statut: statut === 'TOUS' ? '' : statut })}`)

  return (
    <>
      <EnTetePage titre="Quiz à valider"
        resume={statut === 'SOUMIS' ? 'Relisez les quiz soumis par les créateurs, puis validez-les ou refusez-les avec un motif.' : 'Tous les quiz du site, filtrés par statut.'} />
      <div className="barre-outils">
        <Segments libelle="Filtrer par statut" valeur={statut} options={FILTRES}
          changer={(s) => setUrl(s === 'SOUMIS' ? {} : { statut: s })} />
        {donnees && <span className="liste-compte">{pluriel(donnees.length, 'quiz')}</span>}
      </div>

      {chargement && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees?.length === 0 && (
        <EtatVide icone="bouclier" titre={statut === 'SOUMIS' ? 'Rien à valider' : 'Aucun quiz'}
          texte={statut === 'SOUMIS' ? 'Les quiz soumis par les créateurs apparaîtront ici.' : 'Aucun quiz n’a ce statut.'} />
      )}
      {donnees?.length > 0 && (
        <ul className="grille-cartes">
          {donnees.map((q) => (
            <li key={q.id} className="carte-element">
              <div className="carte-element-haut">
                <span className="icone-tuile"><Icone nom="quiz" /></span>
                <div className="carte-element-titre">
                  <strong>{q.titre}</strong>
                  <small>par {q.createur}</small>
                </div>
              </div>
              <div className="carte-element-meta">
                <BadgeStatut statut={q.statut} />
                <span>{q.categorie}</span>
                <span>{pluriel(q.nombreQuestions, 'question')}</span>
                <span>{formaterDateCourte(q.creeLe)}</span>
              </div>
              <div className="carte-actions">
                <Link to={`/admin/quiz/${q.id}`} className="bouton bouton-petit">
                  {q.statut === 'SOUMIS' ? 'Relire' : 'Ouvrir'} <Icone nom="fleche" taille={16} />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
