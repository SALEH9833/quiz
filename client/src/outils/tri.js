import { LOCALE } from './langue.js'
// Trie une copie de la liste selon le critère choisi
export function trier(lignes, tris, tri) {
  const t = tris.find((x) => x.cle === tri.cle)
  return [...lignes].sort((a, b) => {
    const [x, y] = [t.valeur(a), t.valeur(b)]
    const ordre = typeof x === 'string' ? x.localeCompare(y, LOCALE, { sensitivity: 'base' }) : x - y
    return tri.sens === 'asc' ? ordre : -ordre
  })
}
