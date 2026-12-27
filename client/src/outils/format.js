// Petites fonctions d'affichage, partagées par toutes les pages
import { LOCALE, t } from './langue.js'

export const NIVEAUX = [
  { valeur: 'FACILE', libelle: t('Facile') },
  { valeur: 'MOYEN', libelle: t('Moyen') },
  { valeur: 'DIFFICILE', libelle: t('Difficile') },
]

export function libelleNiveau(niveau) {
  return NIVEAUX.find((n) => n.valeur === niveau)?.libelle ?? niveau
}

// 150 → « 2 min 30 s », 45 → « 45 s »
export function formaterDuree(secondes) {
  if (secondes === null || secondes === undefined) return '—'
  const minutes = Math.floor(secondes / 60)
  const reste = secondes % 60
  if (minutes === 0) return t('{s} s', { s: reste })
  return reste === 0 ? t('{m} min', { m: minutes }) : t('{m} min {s} s', { m: minutes, s: reste })
}

const FORMAT_DATE = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })

const FORMAT_DATE_COURTE = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' })

// « 09/12/2026 », pour les tableaux
export function formaterDateCourte(iso) {
  // Sans les marques de sens de l'arabe, et isolée : « 26/12/2026 » se lit pareil dans toutes les langues
  return iso ? `\u2066${FORMAT_DATE_COURTE.format(new Date(iso)).replace(/[\u200e\u200f\u061c]/g, '')}\u2069` : ''
}

export function formaterDate(iso) {
  return iso ? FORMAT_DATE.format(new Date(iso)) : ''
}

// « 3 questions » : le mot suit la langue choisie (voir langue.js)
export { pluriel } from './langue.js'
