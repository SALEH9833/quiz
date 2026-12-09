// Personnages des sessions en direct : un nombre de 0 à 9999 (la « graine ») décrit tout le personnage.
// Le serveur en tire un au hasard à l'entrée ; le participant peut en changer tant que le test n'a pas commencé.
export const COULEURS = ['#cfe84a', '#e07a4f', '#5aa9e6', '#a78bfa', '#f28fb5', '#f6c945', '#5cc08a', '#3fb5b0']
const TAILLES = [COULEURS.length, 3, 4, 3, 6]          // couleur, corps, yeux, bouche, accessoire

export function traits(graine) {
  let reste = Math.abs(Math.trunc(graine)) || 0
  const [couleur, corps, yeux, bouche, accessoire] = TAILLES.map((n) => { const v = reste % n; reste = Math.floor(reste / n); return v })
  return { couleur: COULEURS[couleur], corps, yeux, bouche, accessoire }
}

// Une nouvelle graine, différente de l'actuelle
export function autreGraine(actuelle) {
  let g
  do { g = Math.floor(Math.random() * 10000) } while (g === actuelle)
  return g
}

// Les réactions de la salle d'attente (les mêmes clés que le serveur)
export const REACTIONS = [
  { cle: 'coucou', symbole: '👋', libelle: 'Coucou' },
  { cle: 'feu', symbole: '🔥', libelle: 'En feu' },
  { cle: 'rire', symbole: '😂', libelle: 'Rire' },
  { cle: 'cool', symbole: '😎', libelle: 'Cool' },
  { cle: 'bravo', symbole: '👏', libelle: 'Bravo' },
  { cle: 'fete', symbole: '🎉', libelle: 'Fête' },
]
export const SYMBOLES_REACTION = Object.fromEntries(REACTIONS.map((r) => [r.cle, r.symbole]))
