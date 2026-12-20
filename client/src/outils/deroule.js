import { formaterDuree } from './format.js'
// Déroulé : chacun à son rythme, ou en direct (la même question pour tous), automatique ou piloté
export const ORDRES = [
  { valeur: 'RYTHME', icone: 'melange', libelle: 'Chacun à son rythme', aide: 'Ordre mélangé pour chaque élève : deux voisins n’ont pas la même question au même moment.' },
  { valeur: 'AUTO', icone: 'direct', libelle: 'En direct, automatique', aide: 'La même question pour tous. Après chacune : la correction puis le classement, quelques secondes, et la suite arrive seule (vous pouvez avancer plus tôt).' },
  { valeur: 'PILOTE', icone: 'jouer', libelle: 'En direct, vous pilotez', aide: 'La même question pour tous, avec un chrono de 10 s par question (réglable, ou sans chrono). La correction et le classement restent affichés : c’est vous qui passez à la suite.' },
]

// Le déroulé d'une session existante, d'après ses réglages
// Mode piloté : la durée de chaque question (null : sans chrono)
export const CHRONOS = [null, 10, 15, 20, 30, 45, 60, 90, 120]
export const CHRONO_PAR_DEFAUT = 10
export const libelleChrono = (c) => (c === null ? 'Sans chrono' : `${formaterDuree(c)} par question`)

export const derouleDe = (session) => (session.ordreAleatoire !== false ? 'RYTHME' : session.pilote ? 'PILOTE' : 'AUTO')
