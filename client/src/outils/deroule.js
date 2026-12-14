// Déroulé : chacun à son rythme, ou en direct (la même question pour tous), automatique ou piloté
export const ORDRES = [
  { valeur: 'RYTHME', icone: 'melange', libelle: 'Chacun à son rythme', aide: 'Ordre mélangé pour chaque élève : deux voisins n’ont pas la même question au même moment.' },
  { valeur: 'AUTO', icone: 'direct', libelle: 'En direct, automatique', aide: 'La même question pour tous. Après chacune : la correction puis le classement, quelques secondes, et la suite arrive seule (vous pouvez avancer plus tôt).' },
  { valeur: 'PILOTE', icone: 'jouer', libelle: 'En direct, vous pilotez', aide: 'La même question pour tous. La correction et le classement restent affichés : c’est vous qui passez à la question suivante.' },
]

// Le déroulé d'une session existante, d'après ses réglages
export const derouleDe = (session) => (session.ordreAleatoire !== false ? 'RYTHME' : session.pilote ? 'PILOTE' : 'AUTO')
