// L'image choisie par l'utilisateur, ou à défaut l'initiale de son pseudo
export function Avatar({ utilisateur, grand = false }) {
  const classe = `avatar${grand ? ' avatar-grand' : ''}`
  if (utilisateur.avatar) return <img className={classe} src={utilisateur.avatar} alt="" referrerPolicy="no-referrer" />
  return <span className={classe} aria-hidden="true">{utilisateur.pseudo[0].toUpperCase()}</span>
}
