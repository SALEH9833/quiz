import { formaterDuree } from './format.js'
import { t } from './langue.js'
// Déroulé : chacun à son rythme (avec ou sans correction), ou en direct (la même question pour tous), automatique ou piloté
export const ORDRES = [
  { valeur: 'RYTHME', icone: 'participants', libelle: t('Chacun à son rythme'), aide: t('L’élève répond et passe tout seul à la question suivante, sans attendre les autres. Il voit la correction et ses points.') },
  { valeur: 'RYTHME_SANS', icone: 'masque', libelle: t('Chacun à son rythme, sans correction'), aide: t('L’élève répond et passe tout seul à la question suivante. Il ne voit ni si c’est juste, ni ses points, ni la correction : vous voyez tout dans les résultats.') },
  { valeur: 'AUTO', icone: 'direct', libelle: t('En direct, automatique'), aide: t('La même question pour tous. Après chacune : la correction puis le classement, quelques secondes, et la suite arrive seule (vous pouvez avancer plus tôt).') },
  { valeur: 'PILOTE', icone: 'jouer', libelle: t('En direct, vous pilotez'), aide: t('La même question pour tous, avec un chrono de 10 s par question (réglable, ou sans chrono). La correction et le classement restent affichés : c’est vous qui passez à la suite.') },
]

// Chacun à son rythme (et devoir) : l'ordre des questions
export const ORDRES_QUESTIONS = [
  { valeur: false, libelle: t('L’ordre du quiz, le même pour tous') },
  { valeur: true, libelle: t('Mélangé pour chaque élève') },
]
export const estAsonRythme = (deroule) => deroule === 'RYTHME' || deroule === 'RYTHME_SANS'

// Le déroulé d'une session existante, d'après ses réglages
// Mode piloté : la durée de chaque question (null : sans chrono)
export const CHRONOS = [null, 10, 15, 20, 30, 45, 60, 90, 120]
export const CHRONO_PAR_DEFAUT = 10
export const libelleChrono = (c) => (c === null ? t('Sans chrono') : t('{v1} par question', { v1: formaterDuree(c) }))

export const derouleDe = (session) => (session.ordreAleatoire !== false
  ? (session.sansCorrection ? 'RYTHME_SANS' : 'RYTHME')
  : session.pilote ? 'PILOTE' : 'AUTO')

// Les réglages envoyés au serveur pour un déroulé
export const reglagesDeroule = (valeur) => ({
  ordreAleatoire: valeur === 'RYTHME' || valeur === 'RYTHME_SANS',
  pilote: valeur === 'PILOTE',
  sansCorrection: valeur === 'RYTHME_SANS',
})
