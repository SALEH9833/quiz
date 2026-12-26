// Le texte d'un cours découpé en blocs (voir composants/ContenuCours.jsx pour la mise en forme)

// Une boîte : « :::exercice », « :::solution », « :::astuce », « :::attention » (avec un titre après, facultatif),
// puis son texte sur plusieurs lignes, puis « ::: » seul pour la fermer
export const BOITE = /^:::\s*([a-zA-Zéèà]+)(?:\s+(.*))?$/

// Découpe le texte en blocs : titre, paragraphe, liste, citation, code, boîte
export function lireBlocs(texte) {
  const lignes = String(texte ?? '').replace(/\r\n?/g, '\n').split('\n')
  const blocs = []
  let i = 0
  while (i < lignes.length) {
    const ligne = lignes[i]
    const boite = ligne.trim().match(BOITE)
    if (boite) {
      const contenu = []
      let dansCode = false
      i++
      while (i < lignes.length && (dansCode || !/^:::\s*$/.test(lignes[i].trim()))) {
        if (/^```/.test(lignes[i].trim())) dansCode = !dansCode
        contenu.push(lignes[i++])
      }
      i++
      blocs.push({ type: 'boite', genre: boite[1].toLowerCase(), titre: boite[2]?.trim() ?? '', texte: contenu.join('\n') })
      continue
    }
    if (/^```/.test(ligne.trim())) {
      const code = []
      i++
      while (i < lignes.length && !/^```/.test(lignes[i].trim())) code.push(lignes[i++])
      i++
      blocs.push({ type: 'code', texte: code.join('\n') })
      continue
    }
    const titre = ligne.match(/^(#{1,3})\s+(.+)$/)
    if (titre) { blocs.push({ type: 'titre', niveau: titre[1].length, texte: titre[2].trim() }); i++; continue }
    if (/^\s*[-*]\s+/.test(ligne) || /^\s*\d+[.)]\s+/.test(ligne)) {
      const numerotee = /^\s*\d+[.)]\s+/.test(ligne)
      const elements = []
      while (i < lignes.length && (numerotee ? /^\s*\d+[.)]\s+/ : /^\s*[-*]\s+/).test(lignes[i])) {
        elements.push(lignes[i].replace(numerotee ? /^\s*\d+[.)]\s+/ : /^\s*[-*]\s+/, ''))
        i++
      }
      blocs.push({ type: numerotee ? 'ol' : 'ul', elements })
      continue
    }
    if (/^>\s?/.test(ligne)) {
      const cite = []
      while (i < lignes.length && /^>\s?/.test(lignes[i])) cite.push(lignes[i++].replace(/^>\s?/, ''))
      blocs.push({ type: 'citation', texte: cite.join('\n') })
      continue
    }
    if (!ligne.trim()) { i++; continue }
    const paragraphe = []
    while (i < lignes.length && lignes[i].trim() && !/^(```|#{1,3}\s|>|:::|\s*[-*]\s+|\s*\d+[.)]\s+)/.test(lignes[i])) paragraphe.push(lignes[i++])
    // Une ligne qu'aucun bloc ne prend (« ::: » seul, par exemple) : on la garde comme texte et on avance,
    // sinon la lecture tournerait sans fin
    if (paragraphe.length === 0) paragraphe.push(lignes[i++])
    blocs.push({ type: 'paragraphe', texte: paragraphe.join('\n') })
  }
  return blocs
}

// Les titres du cours (pour le sommaire)
export function sommaire(texte) {
  return lireBlocs(texte).filter((b) => b.type === 'titre' && b.niveau <= 2).map((b, i) => ({ id: `partie-${i + 1}`, texte: b.texte }))
}
