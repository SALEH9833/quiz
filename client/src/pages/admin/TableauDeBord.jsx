import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { STATUTS } from '../../outils/statuts.js'

const ROLES = { JOUEUR: 'Joueurs', CREATEUR: 'Créateurs', ADMIN: 'Admins' }

// BF-A05
export function TableauDeBord() {
  const { donnees: t, erreur, chargement, recharger } = useApi('/admin/tableau-de-bord')
  if (chargement && !t) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />

  return (
    <>
      {t.quiz.aValider > 0 && (
        <Link to="/admin/quiz" className="carte a-valider">
          <strong>{t.quiz.aValider}</strong> quiz en attente de validation →
        </Link>
      )}

      <h2>Utilisateurs</h2>
      <dl className="infos">
        <div><dt>Inscrits</dt><dd>{t.utilisateurs.total}</dd></div>
        <div><dt>Comptes actifs</dt><dd>{t.utilisateurs.actifs}</dd></div>
        {Object.entries(t.utilisateurs.parRole).map(([role, n]) => (
          <div key={role}><dt>{ROLES[role]}</dt><dd>{n}</dd></div>
        ))}
      </dl>

      <h2>Quiz</h2>
      <dl className="infos">
        {Object.entries(t.quiz.parStatut).map(([statut, n]) => (
          <div key={statut}><dt>{STATUTS[statut].libelle}</dt><dd>{n}</dd></div>
        ))}
      </dl>

      <h2>Parties</h2>
      <dl className="infos">
        <div><dt>Lancées</dt><dd>{t.parties.total}</dd></div>
        <div><dt>Terminées</dt><dd>{t.parties.terminees}</dd></div>
        <div><dt>7 derniers jours</dt><dd>{t.parties.septDerniersJours}</dd></div>
        <div><dt>En invité</dt><dd>{t.parties.invites}</dd></div>
        <div><dt>Retirées du classement</dt><dd>{t.parties.retirees}</dd></div>
      </dl>
    </>
  )
}
