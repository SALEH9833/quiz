import { t } from './langue.js'
// L'équipe (créateurs et admins) travaille dans son espace ; le site public est pour les joueurs
export const estEquipe = (u) => Boolean(u) && ['CREATEUR', 'ADMIN'].includes(u.role)

export const accueilEspace = (u) => (u.role === 'ADMIN' ? '/admin' : '/createur')

const PAGES_ESPACE = /^\/(admin|createur|compte)(\/|$)/

// Un joueur inscrit dans une classe (il n'en a qu'une) est un élève : même compte, mais un autre espace
export const estEleve = (u) => Boolean(u?.classe)
export const libelleRole = (u) => (u.role === 'ADMIN' ? t('Administrateur') : u.role === 'CREATEUR' ? t('Professeur') : estEleve(u) ? t('Élève · {nom}', { nom: u.classe.nom }) : t('Joueur'))

// Où envoyer quelqu'un qui vient de se connecter : chacun dans son espace d'abord
// (sauf s'il venait d'une page précise, comme une invitation à une classe)
export function destinationApresConnexion(u, retour) {
  if (!estEquipe(u)) return retour && retour !== '/' ? retour : '/profil'
  return PAGES_ESPACE.test(retour) ? retour : accueilEspace(u)
}
