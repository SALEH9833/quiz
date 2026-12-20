// Les durées proposées pour le temps d'une question, affichées en minutes au-delà de 60 s (formaterDuree)
export const DUREES = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300]

// Les durées du menu, avec la durée actuelle si elle n'est pas dans la liste (ancien quiz, import)
export function dureesAvec(actuelle) {
  if (actuelle === null || actuelle === undefined || actuelle === '') return DUREES
  const n = Number(actuelle)
  return DUREES.includes(n) || !Number.isInteger(n) ? DUREES : [...DUREES, n].sort((a, b) => a - b)
}
