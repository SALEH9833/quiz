// Type « Numérique » : lire un nombre tapé par un humain, et le comparer avec une marge.

export const NOMBRE_MAX = 1e12;

// « 3,14 », « 3.14 », « 1 000 », « -2 », « +0,5 », « ,5 » → nombre ; autre chose → null
export function lireNombre(texte) {
  const t = String(texte ?? '')
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))       // chiffres arabes ٠١٢…
    .replace(/[\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))       // chiffres persans ۰۱۲…
    .replace(/[\s\u00a0\u202f\u066c]/g, '').replace(/[,\u066b]/, '.');
  // Une seule façon de lire chaque texte (pas de retour en arrière coûteux : protège du ReDoS)
  if (t.length > 30 || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && Math.abs(n) <= NOMBRE_MAX ? n : null;
}

// Juste si l'écart ne dépasse pas la marge (petite tolérance pour les arrondis du calcul : 0.1 + 0.2)
export function dansLaMarge(tape, attendu, marge = 0) {
  if (tape === null || attendu === null) return false;
  return Math.abs(tape - attendu) <= (marge ?? 0) + 1e-9 * Math.max(1, Math.abs(attendu));
}
