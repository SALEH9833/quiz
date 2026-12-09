import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useSession } from '../session/useSession.js'
import { Avatar } from './Avatar.jsx'

export function MiseEnPage() {
  return (
    <div className="application">
      <EnTete />
      <main className="contenu">
        <Outlet />
      </main>
      <footer className="pied">Quiz — React, Express, PostgreSQL</footer>
    </div>
  )
}

function EnTete() {
  const { utilisateur, deconnecter } = useSession()
  const naviguer = useNavigate()

  async function seDeconnecter() {
    naviguer('/')        // d'abord quitter la page : une page protégée renverrait sinon vers /connexion
    await deconnecter()
  }

  const createur = utilisateur && ['CREATEUR', 'ADMIN'].includes(utilisateur.role)
  const admin = utilisateur?.role === 'ADMIN'

  return (
    <header className="entete">
      <Link to="/" className="logo">Quiz</Link>
      <nav className="navigation" aria-label="Navigation principale">
        <NavLink to="/" end>Les quiz</NavLink>
        <NavLink to="/classement">Classement</NavLink>
        {createur && <NavLink to="/createur">Mes quiz</NavLink>}
        {admin && <NavLink to="/admin">Administration</NavLink>}
      </nav>
      <div className="compte">
        {utilisateur === undefined ? null : utilisateur ? (
          <>
            <NavLink to="/profil" className="pseudo"><Avatar utilisateur={utilisateur} /> {utilisateur.pseudo}</NavLink>
            <button type="button" className="bouton bouton-lien" onClick={seDeconnecter}>
              Déconnexion
            </button>
          </>
        ) : (
          <>
            <NavLink to="/connexion">Connexion</NavLink>
            <Link to="/inscription" className="bouton">Inscription</Link>
          </>
        )}
      </div>
    </header>
  )
}
