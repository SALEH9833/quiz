// Texte à trous, côté navigateur. Le serveur garde l'énoncé avec ___ à la place de chaque mot
// et une réponse par trou (les variantes acceptées séparées par |).
export const TROU = '___'

// « Le port ___ » + [443] → « Le port [443] » (pour modifier la question, ou l'exporter)
export function reconstruire(enonce, reponses) {
  let i = 0
  return String(enonce ?? '').split(TROU).reduce((texte, morceau, k) => (k === 0 ? morceau : `${texte}[${reponses[i++]?.texte ?? ''}]${morceau}`), '')
}

// Le nombre de mots entre crochets dans le texte du professeur
export const compterTrous = (texte) => (String(texte ?? '').match(/\[[^[\]]+\]/g) ?? []).length

// « Context|Contexte » → « Context ou Contexte »
export const variantes = (texte) => String(texte ?? '').split('|').join(' ou ')

// Les mots tapés par l'élève, gardés en JSON par le serveur
export function motsTapes(texteSaisi) {
  try {
    const mots = JSON.parse(texteSaisi ?? '[]')
    return Array.isArray(mots) ? mots : []
  } catch {
    return []
  }
}
