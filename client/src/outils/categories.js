import { LOCALE, t } from './langue.js'

// Le nom affiché d'une catégorie : les catégories communes (créées par l'administration) sont traduites,
// celles des professeurs restent telles qu'ils les ont écrites
const COMMUNES = {
  'Bases de données': t('Bases de données'),
  Cybersécurité: t('Cybersécurité'),
  'Développement web': t('Développement web'),
  JavaScript: 'JavaScript',
  Mathématiques: t('Mathématiques'),
  Programmation: t('Programmation'),
  Réseau: t('Réseau'),
  Systèmes: t('Systèmes'),
  'Sans catégorie': t('Sans catégorie'),
}
export const nomCategorie = (nom) => (nom ? COMMUNES[nom] ?? nom : nom)

// Les catégories présentes dans une liste de quiz, avec leur nombre de quiz, triées par nom
// Un quiz sans catégorie a l'identifiant « sans » (le serveur comprend ?categorieId=sans)
export const idCategorie = (q) => q.categorieId ?? 'sans'
export function categoriesDe(quiz) {
  const parId = new Map()
  for (const q of quiz) {
    const id = idCategorie(q)
    const c = parId.get(id) ?? { id, nom: nomCategorie(q.categorie ?? 'Sans catégorie'), nombre: 0 }
    c.nombre++
    parId.set(id, c)
  }
  return [...parId.values()].sort((a, b) => a.nom.localeCompare(b.nom, LOCALE))
}
