import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { STATUTS } from '../../outils/statuts.js'
import { LOCALE, t, pluriel } from '../../outils/langue.js'

const ROLES = { JOUEUR: t('Joueurs'), CREATEUR: t('Créateurs'), ADMIN: t('Admins') }

// BF-A05 : la vue d'ensemble, et ce qui attend une décision
export function TableauDeBord() {
  const { utilisateur } = useSession()
  const { donnees: tx, erreur, chargement, recharger } = useApi('/admin/tableau-de-bord')
  if (chargement && !tx) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />

  const aujourdhui = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const resume = t('{aujourdhui}. Les professeurs publient eux-mêmes leurs quiz : relisez-les dans « Quiz publiés ».', { aujourdhui })

  const chiffres = [
    ['Comptes', tx.utilisateurs.total, `${tx.utilisateurs.actifs} actifs`],
    [t('Quiz publiés'), tx.quiz.parStatut.PUBLIE, t('{total} au total', { total: tx.quiz.total })],
    [t('Parties, 7 jours'), tx.parties.septDerniersJours, t('{total} depuis le début', { total: tx.parties.total })],
    [t('Parties terminées'), tx.parties.terminees, t('dont {invites} en invité', { invites: tx.parties.invites })],
  ]

  const aTraiter = [
    tx.demandesProfesseur > 0 && { lien: '/admin/demandes', icone: 'verifie', titre: pluriel(tx.demandesProfesseur, 'demande de compte professeur', 'demandes de compte professeur'), detail: t('Accepter ou refuser avec un motif') },
    tx.parties.retirees > 0 && { lien: '/admin/parties', icone: 'liste', titre: pluriel(tx.parties.retirees, 'score retiré du classement', 'scores retirés du classement'), detail: t('À revoir si besoin') },
    { lien: '/admin/utilisateurs', icone: 'utilisateurs', titre: pluriel(tx.utilisateurs.parRole.CREATEUR, 'créateur'), detail: t('Gérer les rôles et les comptes') },
  ].filter(Boolean)

  const max = Math.max(1, ...Object.values(tx.quiz.parStatut))

  return (
    <>
      <EnTetePage titre={`Bonjour ${utilisateur.pseudo}`} resume={resume}>
        <Link to="/createur/nouveau" className="bouton bouton-pilule"><Icone nom="plus" taille={16} />{' '}{t('Nouveau quiz')}</Link>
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
          <h2 className="titre-carte">{t('Quiz par statut')}</h2>
          <ul className="barres-statut">
            {Object.entries(tx.quiz.parStatut).map(([statut, n]) => (
              <li key={statut}>
                <span>{STATUTS[statut].libelle}</span>
                <span className="barre-statut"><span className={STATUTS[statut].classe} style={{ width: `${(n / max) * 100}%` }} /></span>
                <strong>{n}</strong>
              </li>
            ))}
          </ul>
          <h2 className="titre-carte">{t('Comptes par rôle')}</h2>
          <ul className="roles">
            {Object.entries(tx.utilisateurs.parRole).map(([role, n]) => (
              <li key={role}><strong>{n}</strong> {ROLES[role]}</li>
            ))}
          </ul>
        </section>

        <section className="carte">
          <h2 className="titre-carte">{t('À traiter')}</h2>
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
