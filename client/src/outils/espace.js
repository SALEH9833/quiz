// L'équipe (créateurs et admins) travaille dans son espace ; le site public est pour les joueurs
export const estEquipe = (u) => Boolean(u) && ['CREATEUR', 'ADMIN'].includes(u.role)

export const accueilEspace = (u) => (u.role === 'ADMIN' ? '/admin' : '/createur')

const PAGES_ESPACE = /^\/(admin|createur|compte)(\/|$)/

// Où envoyer quelqu'un qui vient de se connecter : l'équipe va toujours dans son espace
export function destinationApresConnexion(u, retour) {
  if (!estEquipe(u)) return retour
  return PAGES_ESPACE.test(retour) ? retour : accueilEspace(u)
}
