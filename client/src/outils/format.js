// Petites fonctions d'affichage, partagées par toutes les pages

export const NIVEAUX = [
  { valeur: 'FACILE', libelle: 'Facile' },
  { valeur: 'MOYEN', libelle: 'Moyen' },
  { valeur: 'DIFFICILE', libelle: 'Difficile' },
]

export function libelleNiveau(niveau) {
  return NIVEAUX.find((n) => n.valeur === niveau)?.libelle ?? niveau
}

// 150 → « 2 min 30 s », 45 → « 45 s »
export function formaterDuree(secondes) {
  if (secondes === null || secondes === undefined) return '—'
  const minutes = Math.floor(secondes / 60)
  const reste = secondes % 60
  if (minutes === 0) return `${reste} s`
  return reste === 0 ? `${minutes} min` : `${minutes} min ${reste} s`
}

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

const FORMAT_DATE_COURTE = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })

// « 09/12/2026 », pour les tableaux
export function formaterDateCourte(iso) {
  return iso ? FORMAT_DATE_COURTE.format(new Date(iso)) : ''
}

export function formaterDate(iso) {
  return iso ? FORMAT_DATE.format(new Date(iso)) : ''
}

export function pluriel(nombre, singulier, pluriel = `${singulier}s`) {
  return `${nombre} ${nombre > 1 ? pluriel : singulier}`
}
