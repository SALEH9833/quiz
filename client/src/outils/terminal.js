// Lire un bloc « :::terminal » d'un cours : son langage, le code de départ, la base SQL et le résultat attendu
// Un terminal d'entraînement dans un cours : l'élève modifie le code et l'exécute dans son navigateur.
//   :::terminal python            (ou js, sql, html)
//   le code de départ
//   --- base                      (SQL seulement : les tables créées avant chaque exécution, cachées)
//   CREATE TABLE …
//   --- attendu                   (facultatif : le résultat attendu, pour « Bravo, c'est juste »)
//   ce que le programme doit afficher
//   :::
const LANGAGES = {
  js: { nom: 'JavaScript', moteur: 'js' }, javascript: { nom: 'JavaScript', moteur: 'js' },
  python: { nom: 'Python', moteur: 'python' }, py: { nom: 'Python', moteur: 'python' },
  sql: { nom: 'SQL', moteur: 'sql' },
  html: { nom: 'HTML / CSS', moteur: 'html' }, css: { nom: 'HTML / CSS', moteur: 'html' },
}

export function lireTerminal(langage, texte) {
  const l = LANGAGES[String(langage).toLowerCase().trim()] ?? LANGAGES.js
  const parties = { code: [], base: [], attendu: [] }
  let partie = 'code'
  for (const ligne of String(texte ?? '').split('\n')) {
    const m = ligne.trim().match(/^---\s*(base|attendu|r[ée]sultat attendu)\s*$/i)
    if (m) { partie = /base/i.test(m[1]) ? 'base' : 'attendu'; continue }
    parties[partie].push(ligne)
  }
  const net = (t) => t.join('\n').replace(/^\n+|\s+$/g, '')
  return { ...l, code: net(parties.code), base: net(parties.base), attendu: net(parties.attendu) }
}

