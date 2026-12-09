// Les catégories présentes dans une liste de quiz, avec leur nombre de quiz, triées par nom
export function categoriesDe(quiz) {
  const parId = new Map()
  for (const q of quiz) {
    const c = parId.get(q.categorieId) ?? { id: q.categorieId, nom: q.categorie, nombre: 0 }
    c.nombre++
    parId.set(q.categorieId, c)
  }
  return [...parId.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}
