import { LOCALE } from './langue.js'
// Type « Numérique » : lire un nombre tapé (virgule ou point, espaces) et l'afficher à la française.
// La même lecture que le serveur (serveur, src/nombre.js), qui revérifie tout.
export function lireNombre(texte) {
  const t = String(texte ?? '')
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))       // chiffres arabes ٠١٢…
    .replace(/[\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))       // chiffres persans ۰۱۲…
    .replace(/[\s\u00a0\u202f\u066c]/g, '').replace(/[,\u066b]/, '.')
  // Une seule façon de lire chaque texte (pas de retour en arrière coûteux : protège du ReDoS)
  if (t.length > 30 || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) && Math.abs(n) <= 1e12 ? n : null
}

// 3.14 → « 3,14 » ; avec une marge : « 3,14 (± 0,01) »
export function formaterNombre(valeur, marge) {
  const n = typeof valeur === 'number' ? valeur : lireNombre(valeur)
  // Espace des milliers seulement à partir de 10 000 (une année reste « 2008 »)
  const ecrire = (x) => x.toLocaleString(LOCALE, { maximumFractionDigits: 10, useGrouping: Math.abs(x) >= 10000 })
  const texte = n === null ? String(valeur ?? '') : ecrire(n)
  return marge ? `${texte} (± ${ecrire(Number(marge))})` : texte
}
