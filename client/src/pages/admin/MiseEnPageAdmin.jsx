import { NavLink, Outlet } from 'react-router'

export function MiseEnPageAdmin() {
  return (
    <section>
      <h1>Administration</h1>
      <nav className="onglets" aria-label="Administration">
        <NavLink to="/admin" end>Tableau de bord</NavLink>
        <NavLink to="/admin/quiz">Quiz</NavLink>
        <NavLink to="/admin/utilisateurs">Utilisateurs</NavLink>
        <NavLink to="/admin/categories">Catégories</NavLink>
        <NavLink to="/admin/parties">Scores</NavLink>
      </nav>
      <Outlet />
    </section>
  )
}
