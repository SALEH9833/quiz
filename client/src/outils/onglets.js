// Chaque onglet du site s'annonce sur un canal partagé par tous les onglets du même navigateur.
// Pendant un examen, la salle d'examen écoute ce canal : un autre onglet du site qui s'ouvre = écart.
export const CANAL_ONGLETS = 'quiz-onglets'

export function annoncerOnglet() {
  if (typeof BroadcastChannel === 'undefined') return
  const canal = new BroadcastChannel(CANAL_ONGLETS)
  canal.postMessage({ type: 'nouvel-onglet', chemin: window.location.pathname })
  canal.close()
}
