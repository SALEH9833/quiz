import { Link } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { Avatar } from '../composants/Avatar.jsx'
import { FormulairesCompte } from '../composants/FormulairesCompte.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Icone } from '../composants/Icone.jsx'
import { TableTriable } from '../composants/TableTriable.jsx'
import { BarreReussite } from '../composants/BarreReussite.jsx'
import { formaterDate, formaterDateCourte, formaterDuree } from '../outils/format.js'

// BF-P10 (historique) et BF-P11 (modifier son profil)
export function Profil() {
  const { utilisateur } = useSession()
  const historique = useApi('/comptes/moi/parties')
  const parties = historique.donnees ?? []
  const meilleur = parties.reduce((m, p) => Math.max(m, p.score), 0)
  const total = parties.reduce((t, p) => t + p.score, 0)
  const bonnes = parties.reduce((t, p) => t + p.bonnesReponses, 0)
  const questions = parties.reduce((t, p) => t + p.nombreQuestions, 0)

  return (
    <section className="page">
      <div className="plateau plateau-profil">
        <div className="profil-entete">
          <Avatar utilisateur={utilisateur} grand />
          <div>
            <p className="plateau-categorie">Mon espace joueur</p>
            <h1>{utilisateur.pseudo}</h1>
            <p className="meta">{utilisateur.email} · membre depuis le {formaterDate(utilisateur.creeLe)}</p>
          </div>
        </div>
        <dl className="profil-chiffres">
          <div><dt>Parties jouées</dt><dd>{parties.length}</dd></div>
          <div><dt>Meilleur score</dt><dd>{meilleur}</dd></div>
          <div><dt>Points cumulés</dt><dd>{total}</dd></div>
          <div><dt>Bonnes réponses</dt><dd>{questions ? Math.round((bonnes / questions) * 100) : 0} %</dd></div>
        </dl>
      </div>

      <div className="titre-actions">
        <h2>Mes parties</h2>
        <Link to="/" className="bouton bouton-pilule bouton-citron">Jouer un quiz <Icone nom="fleche" /></Link>
      </div>
      <Historique {...historique} />

      <h2>Mon profil</h2>
      <FormulairesCompte />
    </section>
  )
}

const COLONNES = [
  { cle: 'quiz', titre: 'Quiz', rendu: (p) => (
    <>
      <Link to={`/quiz/${p.quizId}`}>{p.quiz}</Link>
      {p.retireeDuClassement && <span className="badge badge-difficile" title="Retirée par un administrateur"> hors classement</span>}
    </>
  ) },
  { cle: 'score', titre: 'Score', nombre: true, rendu: (p) => <strong>{p.score}</strong> },
  { cle: 'reussite', titre: 'Réussite', nombre: true, valeur: (p) => p.bonnesReponses / (p.nombreQuestions || 1),
    rendu: (p) => <BarreReussite bonnes={p.bonnesReponses} total={p.nombreQuestions} /> },
  { cle: 'dureeSecondes', titre: 'Durée', nombre: true, rendu: (p) => formaterDuree(p.dureeSecondes) },
  { cle: 'termineeLe', titre: 'Date', valeur: (p) => new Date(p.termineeLe).getTime(), nombre: true, rendu: (p) => formaterDateCourte(p.termineeLe) },
  { cle: 'correction', titre: '', triable: false, rendu: (p) => <Link to={`/partie/${p.id}/resultat`}>Correction</Link> },
]

function Historique({ donnees, erreur, chargement, recharger }) {
  if (chargement) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />
  if (donnees.length === 0) {
    return <p className="vide">Aucune partie terminée pour l’instant. <Link to="/">Choisir un quiz</Link></p>
  }
  return <TableTriable colonnes={COLONNES} lignes={donnees} triInitial={{ cle: 'termineeLe', sens: 'desc' }} />
}
