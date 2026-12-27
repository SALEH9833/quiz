import { Suspense } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { useSession } from '../session/useSession.js'
import { Chargement } from './Chargement.jsx'
import { accueilEspace, estEquipe } from '../outils/espace.js'
import { t } from '../outils/langue.js'

// Protège un groupe de pages : <RouteProtegee roles={['ADMIN']} /> autour des routes enfants.
// Ce n'est qu'un confort d'affichage : la VRAIE protection reste côté serveur (401/403).
export function RouteProtegee({ roles }) {
  const { utilisateur } = useSession()
  const location = useLocation()

  if (utilisateur === undefined) return <Chargement texte={t('Vérification de la session…')} />
  if (utilisateur === null) {
    const retour = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/connexion?retour=${retour}`} replace />
  }
  if (roles && !roles.includes(utilisateur.role)) {
    return (
      <section className="page page-centree">
        <h1>{t('Accès réservé')}</h1>
        <p>{t('Cette page n’est pas accessible avec votre rôle (')}{utilisateur.role.toLowerCase()}).</p>
        <Link to={estEquipe(utilisateur) ? accueilEspace(utilisateur) : '/'} className="bouton bouton-pilule">
          {estEquipe(utilisateur) ? t('Retour à mon espace') : t('Retour aux quiz')}
        </Link>
      </section>
    )
  }
  // Les pages protégées sont chargées à la demande : on affiche « Chargement… » le temps du téléchargement
  return (
    <Suspense fallback={<Chargement />}>
      <Outlet />
    </Suspense>
  )
}
