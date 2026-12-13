import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { STATUTS } from '../../outils/statuts.js'

const ROLES = { JOUEUR: 'Joueurs', CREATEUR: 'Créateurs', ADMIN: 'Admins' }

// BF-A05 : la vue d'ensemble, et ce qui attend une décision
export function TableauDeBord() {
  const { utilisateur } = useSession()
  const { donnees: t, erreur, chargement, recharger } = useApi('/admin/tableau-de-bord')
  if (chargement && !t) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />

  const aujourdhui = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const resume = t.quiz.aValider > 0
    ? `${aujourdhui}. ${t.quiz.aValider} quiz attend${t.quiz.aValider > 1 ? 'ent' : ''} votre validation.`
    : `${aujourdhui}. Aucun quiz en attente : tout est à jour.`

  const chiffres = [
    ['Comptes', t.utilisateurs.total, `${t.utilisateurs.actifs} actifs`],
    ['Quiz publiés', t.quiz.parStatut.PUBLIE, `${t.quiz.total} au total`],
    ['Parties, 7 jours', t.parties.septDerniersJours, `${t.parties.total} depuis le début`],
    ['Parties terminées', t.parties.terminees, `dont ${t.parties.invites} en invité`],
  ]

  const aTraiter = [
    t.demandesProfesseur > 0 && { lien: '/admin/demandes', icone: 'verifie', titre: `${t.demandesProfesseur} demande${t.demandesProfesseur > 1 ? 's' : ''} de compte professeur`, detail: 'Accepter ou refuser avec un motif' },
    t.quiz.aValider > 0 && { lien: '/admin/quiz', icone: 'bouclier', titre: `${t.quiz.aValider} quiz à valider`, detail: 'Relire, puis valider ou refuser avec un motif' },
    t.parties.retirees > 0 && { lien: '/admin/parties', icone: 'liste', titre: `${t.parties.retirees} score${t.parties.retirees > 1 ? 's' : ''} retiré${t.parties.retirees > 1 ? 's' : ''} du classement`, detail: 'À revoir si besoin' },
    { lien: '/admin/utilisateurs', icone: 'utilisateurs', titre: `${t.utilisateurs.parRole.CREATEUR} créateur${t.utilisateurs.parRole.CREATEUR > 1 ? 's' : ''}`, detail: 'Gérer les rôles et les comptes' },
  ].filter(Boolean)

  const max = Math.max(1, ...Object.values(t.quiz.parStatut))

  return (
    <>
      <EnTetePage titre={`Bonjour ${utilisateur.pseudo}`} resume={resume}>
        <Link to="/createur/nouveau" className="bouton bouton-pilule"><Icone nom="plus" taille={16} /> Nouveau quiz</Link>
      </EnTetePage>

      <div className="cartes-chiffres">
        {chiffres.map(([libelle, valeur, detail]) => (
          <div key={libelle} className="carte-chiffre">
            <span>{libelle}</span>
            <strong>{valeur}</strong>
            <small>{detail}</small>
          </div>
        ))}
      </div>

      <div className="rapport-grille grille-deux">
        <section className="carte">
          <h2 className="titre-carte">Quiz par statut</h2>
          <ul className="barres-statut">
            {Object.entries(t.quiz.parStatut).map(([statut, n]) => (
              <li key={statut}>
                <span>{STATUTS[statut].libelle}</span>
                <span className="barre-statut"><span className={STATUTS[statut].classe} style={{ width: `${(n / max) * 100}%` }} /></span>
                <strong>{n}</strong>
              </li>
            ))}
          </ul>
          <h2 className="titre-carte">Comptes par rôle</h2>
          <ul className="roles">
            {Object.entries(t.utilisateurs.parRole).map(([role, n]) => (
              <li key={role}><strong>{n}</strong> {ROLES[role]}</li>
            ))}
          </ul>
        </section>

        <section className="carte">
          <h2 className="titre-carte">À traiter</h2>
          <ul className="a-traiter">
            {aTraiter.map((x) => (
              <li key={x.lien}>
                <Link to={x.lien}>
                  <span className="a-traiter-icone"><Icone nom={x.icone} taille={18} /></span>
                  <span><strong>{x.titre}</strong><small>{x.detail}</small></span>
                  <Icone nom="chevron" taille={18} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
