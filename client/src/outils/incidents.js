// Les écarts détectés pendant un examen ou une session surveillée

// Ce que l'élève lit quand il est exclu
export const RAISONS = {
  ONGLET_CACHE: 'Vous avez changé d’onglet ou réduit la fenêtre.',
  FENETRE_QUITTEE: 'Vous êtes passé dans une autre fenêtre ou une autre application.',
  PLEIN_ECRAN_QUITTE: 'Vous êtes sorti du plein écran.',
  AUTRE_ONGLET: 'Un autre onglet du site a été ouvert.',
  PAGE_QUITTEE: 'Vous avez rechargé ou quitté la page.',
}

// Ce que le professeur lit
export const LIBELLES_INCIDENT = {
  ONGLET_CACHE: 'a changé d’onglet',
  FENETRE_QUITTEE: 'a quitté la fenêtre',
  PLEIN_ECRAN_QUITTE: 'est sorti du plein écran',
  AUTRE_ONGLET: 'a ouvert un autre onglet du site',
  PAGE_QUITTEE: 'a rechargé ou fermé la page',
  AUTRE_NAVIGATEUR: 'a utilisé un autre navigateur',
  COPIE: 'a tenté de copier',
}

// Ce que l'élève lit quand le professeur est seulement alerté (session libre), ou averti avant l'exclusion
export const AVERTISSEMENTS = {
  PLEIN_ECRAN_QUITTE: 'Vous êtes sorti du plein écran.',
  PAGE_QUITTEE: 'Vous avez rechargé la page.',
  ONGLET_CACHE: 'Vous avez quitté le test (autre onglet).',
  FENETRE_QUITTEE: 'Vous êtes passé dans une autre application.',
  AUTRE_ONGLET: 'Un autre onglet du site a été ouvert.',
  COPIE: 'Copier est désactivé pendant le test.',
}

export const pleinEcranPossible = () => Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen)
export const quitterPleinEcran = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }
