// Le nom d'un visiteur sans compte (commentaires, avis), gardé dans ce navigateur pour la prochaine fois
const CLE_NOM = 'quiz.nom-visiteur'

export function lireNomVisiteur() {
  try { return localStorage.getItem(CLE_NOM) ?? '' } catch { return '' }
}

export function garderNomVisiteur(nom) {
  try { localStorage.setItem(CLE_NOM, nom.trim()) } catch { /* stockage refusé : tant pis */ }
}
