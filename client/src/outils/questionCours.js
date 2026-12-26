// Les petits tests d'un cours, comme sur W3Schools : on lit une partie, on répond tout de suite, on sait si c'est juste.
// Dans le texte d'un chapitre :
//
//   :::question Quelle balise crée un paragraphe ?      (la question, sur la ligne d'ouverture ou en dessous)
//   - [ ] <h1>
//   - [x] <p>                                            (x : bonne réponse ; plusieurs x = plusieurs à cocher)
//   - [ ] <br>
//   --- explication
//   p veut dire « paragraph ».
//   :::
//
//   :::question Complétez pour afficher Bonjour dans la console
//   console.[[log]]("Bonjour");                          (un trou : la réponse entre [[ ]], variantes séparées par |)
//   :::
//
// La correction se fait dans le navigateur : c'est de l'entraînement, rien n'est noté.
import { createContext } from 'react'

const OPTION = /^\s*[-*]\s*\[( |x|X)\]\s+(.*)$/
const TROU = /\[\[([^\]]+)\]\]/g

export function lireQuestion(titre, texte) {
  const lignes = String(texte ?? '').split('\n')
  const fin = lignes.findIndex((l) => /^---\s*explication\s*$/i.test(l.trim()))
  const corps = fin >= 0 ? lignes.slice(0, fin) : lignes
  const explication = fin >= 0 ? lignes.slice(fin + 1).join('\n').trim() : ''
  const options = []
  const enonce = []
  const code = []
  for (const l of corps) {
    const m = l.match(OPTION)
    if (m) options.push({ texte: m[2].trim(), juste: m[1].toLowerCase() === 'x' })
    else if (/\[\[[^\]]+\]\]/.test(l)) code.push(l)
    else if (l.trim()) enonce.push(l.trim())
  }
  const question = [titre, ...enonce].filter(Boolean).join(' ').trim()
  if (code.length) {
    // Texte à trous : chaque morceau est du texte ou un trou (avec ses réponses acceptées)
    const morceaux = []
    const tout = code.join('\n')
    let debut = 0
    for (const m of tout.matchAll(TROU)) {
      if (m.index > debut) morceaux.push({ texte: tout.slice(debut, m.index) })
      morceaux.push({ trou: m[1].split('|').map((r) => r.trim()).filter(Boolean) })
      debut = m.index + m[0].length
    }
    if (debut < tout.length) morceaux.push({ texte: tout.slice(debut) })
    return { genre: 'trous', question, morceaux, explication }
  }
  if (options.length >= 2 && options.some((o) => o.juste)) {
    return { genre: options.filter((o) => o.juste).length > 1 ? 'plusieurs' : 'une', question, options, explication }
  }
  return { genre: 'invalide', question, explication }
}

// Comparer un trou sans tenir compte des majuscules ni des espaces autour
const net = (t) => String(t ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
export const trouJuste = (reponse, acceptees) => acceptees.some((a) => net(a) === net(reponse))

// Une clé stable pour une question (pour se souvenir qu'elle est réussie) : un petit hachage de son texte
export function cleQuestion(titre, texte) {
  let h = 5381
  for (const c of `${titre}\n${texte}`) h = ((h << 5) + h + c.charCodeAt(0)) | 0
  return (h >>> 0).toString(36)
}

// La page du cours donne aux questions de quoi noter qu'elles sont réussies (progression du chapitre)
export const ContexteTests = createContext(null)

// Les tests d'un texte de chapitre (leurs clés), pour compter ceux qui sont réussis
export function testsDuTexte(texte, lireBlocs) {
  return lireBlocs(texte).filter((b) => b.type === 'boite' && (b.genre === 'question' || b.genre === 'test')).map((b) => cleQuestion(b.titre, b.texte))
}
