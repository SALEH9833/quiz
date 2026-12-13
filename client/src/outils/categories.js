// Les catégories présentes dans une liste de quiz, avec leur nombre de quiz, triées par nom
// Un quiz sans catégorie a l'identifiant « sans » (le serveur comprend ?categorieId=sans)
export const idCategorie = (q) => q.categorieId ?? 'sans'
export function categoriesDe(quiz) {
  const parId = new Map()
  for (const q of quiz) {
    const id = idCategorie(q)
    const c = parId.get(id) ?? { id, nom: q.categorie ?? 'Sans catégorie', nombre: 0 }
    c.nombre++
    parId.set(id, c)
  }
  return [...parId.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}
