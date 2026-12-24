// Un texte qui peut contenir des formules LaTeX : $x^2$ dans la ligne, $$\int_0^1 x\,dx$$ sur sa propre ligne.
// « 5$ et 10$ » reste du texte : une formule ne commence ni ne finit par une espace.
const FORMULE = /\$\$([^$]+?)\$\$|\$(?!\s)([^$\n]*?[^\s$])\$/g

export function decouperFormules(texte) {
  if (typeof texte !== 'string' || !texte.includes('$')) return [{ texte: texte ?? '' }]
  const morceaux = []
  let fin = 0
  for (const m of texte.matchAll(FORMULE)) {
    if (m.index > fin) morceaux.push({ texte: texte.slice(fin, m.index) })
    morceaux.push({ formule: m[1] ?? m[2], bloc: m[1] !== undefined })
    fin = m.index + m[0].length
  }
  if (fin < texte.length) morceaux.push({ texte: texte.slice(fin) })
  return morceaux
}

