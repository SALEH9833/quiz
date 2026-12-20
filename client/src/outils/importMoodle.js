// Import Moodle XML : le format que les professeurs exportent depuis la banque de questions de Moodle
// (Banque de questions, Exporter, « Format Moodle XML »). Lu dans le navigateur, comme Excel et CSV.
// Types repris : choix multiple (une ou plusieurs bonnes réponses), vrai/faux, réponse courte, numérique.
// Les autres (composition, appariement, cloze…) sont signalés et ignorés.

const ECART_MAX = 6          // réponses par question, comme dans l'éditeur

// Le HTML de Moodle (<p>, <br>, entités) en texte simple ; un bloc <pre> devient l'extrait de code.
// Lu caractère par caractère, sans jamais le donner à un analyseur HTML : le texte ne sera jamais interprété
// comme du HTML (et React l'affichera échappé).
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç' }
function decoder(texte) {
  return texte.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,8});/gi, (tout, nom) => {
    if (nom[0] === '#') {
      const n = nom[1].toLowerCase() === 'x' ? parseInt(nom.slice(2), 16) : parseInt(nom.slice(1), 10)
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
    }
    return ENTITES[nom.toLowerCase()] ?? tout
  })
}
const RETOURS = new Set(['br', 'p', '/p', 'div', '/div', 'li', '/li', 'tr', '/tr', 'h1', 'h2', 'h3', 'h4', '/h1', '/h2', '/h3', '/h4'])
function lireHtml(html) {
  let texte = ''
  let code = ''
  let dansPre = false
  for (let i = 0; i < html.length; i++) {
    if (html[i] !== '<') {
      if (dansPre) code += html[i]
      else texte += html[i]
      continue
    }
    const fin = html.indexOf('>', i)
    if (fin === -1) break                                   // balise jamais fermée : on s'arrête là
    const nom = html.slice(i + 1, fin).trim().split(/[\s/]/, 1)[0].toLowerCase()
    const fermante = html[i + 1] === '/'
    const balise = fermante ? `/${html.slice(i + 2, fin).trim().split(/\s/, 1)[0].toLowerCase()}` : nom
    // <script> et <style> : leur contenu n'est pas du texte de la question
    if (balise === 'script' || balise === 'style') {
      const fermeture = html.toLowerCase().indexOf(`</${balise}`, fin)
      i = fermeture === -1 ? html.length : html.indexOf('>', fermeture)
      if (i === -1) break
      continue
    }
    if (balise === 'pre') dansPre = true
    else if (balise === '/pre') { dansPre = false; code += '\n\n' }
    else if (RETOURS.has(balise)) { if (dansPre) code += '\n'; else texte += '\n' }
    i = fin
  }
  return {
    texte: decoder(texte).replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n+/g, '\n').replace(/ *\n */g, '\n').trim(),
    code: decoder(code).replace(/\s+$/, ''),
  }
}

const enfant = (noeud, nom) => [...noeud.children].find((c) => c.tagName === nom) ?? null
const texteDe = (noeud) => enfant(noeud, 'text')?.textContent ?? ''

// Les points de Moodle (defaultgrade, ex. 1.0000000) au quart de point, entre 0 et 100
function points(valeur) {
  const n = Number(valeur)
  if (!Number.isFinite(n) || n < 0) return 1
  return Math.min(100, Math.round(n * 4) / 4)
}

// Le texte d'un fichier Moodle XML → des questions au format de l'application, et les questions ignorées
export function lireMoodleXml(texte, analyseur = new DOMParser()) {
  const doc = analyseur.parseFromString(String(texte).replace(/^\uFEFF/, ''), 'application/xml')
  if (doc.querySelector('parsererror') || doc.documentElement.tagName !== 'quiz') {
    throw new Error('Fichier XML illisible : exportez les questions depuis Moodle au « Format Moodle XML »')
  }
  const questions = []
  const ignorees = []
  let numero = 0
  for (const q of doc.documentElement.children) {
    if (q.tagName !== 'question') continue
    const type = q.getAttribute('type')
    if (type === 'category') continue                       // une catégorie de la banque, pas une question
    numero += 1
    try {
      questions.push({ numero, question: convertirQuestion(q, type) })
    } catch (err) {
      ignorees.push({ numero, erreur: err.message })
    }
  }
  return { questions, ignorees }
}

const NOMS = { essay: 'composition', matching: 'appariement', cloze: 'réponses intégrées (cloze)', multianswer: 'réponses intégrées (cloze)',
  description: 'description (pas une question)', ddwtos: 'glisser-déposer', gapselect: 'menus déroulants', calculated: 'calculée', randomsamatch: 'appariement aléatoire' }

function convertirQuestion(q, type) {
  const { texte: enonce, code } = lireHtml(texteDe(enfant(q, 'questiontext') ?? q))
  const nom = texteDe(enfant(q, 'name') ?? q).trim()
  const explication = lireHtml(texteDe(enfant(q, 'generalfeedback') ?? q)).texte
  const base = {
    enonce: enonce || nom,
    explication: explication || null,
    extraitCode: code || null,
    temps: 30,
    bareme: points(enfant(q, 'defaultgrade')?.textContent),
  }
  if (!base.enonce) throw new Error('question vide')
  const reponses = [...q.children].filter((c) => c.tagName === 'answer')
    .map((a) => ({ texte: lireHtml(texteDe(a)).texte, fraction: Number(a.getAttribute('fraction')) || 0, tolerance: enfant(a, 'tolerance')?.textContent }))
    .filter((a) => a.texte !== '')

  if (type === 'truefalse') {
    const vrai = reponses.find((a) => a.texte.toLowerCase() === 'true' || a.texte.toLowerCase() === 'vrai')
    if (!vrai) throw new Error('vrai/faux sans réponse « true »')
    return { ...base, type: 'VRAI_FAUX', reponses: [{ texte: 'Vrai', estCorrecte: vrai.fraction > 0 }, { texte: 'Faux', estCorrecte: vrai.fraction <= 0 }] }
  }
  if (type === 'multichoice') {
    if (reponses.length < 2) throw new Error('choix multiple : au moins 2 réponses')
    if (reponses.length > ECART_MAX) throw new Error(`choix multiple : ${reponses.length} réponses, ${ECART_MAX} au plus ici`)
    const bonnes = reponses.filter((a) => a.fraction > 0).length
    if (bonnes === 0) throw new Error('choix multiple sans bonne réponse')
    const unique = enfant(q, 'single')?.textContent.trim() !== 'false' || bonnes === 1
    return { ...base, type: unique ? 'QCM_UNIQUE' : 'QCM_MULTIPLE', reponses: reponses.map((a) => ({ texte: a.texte, estCorrecte: a.fraction > 0 })) }
  }
  if (type === 'shortanswer') {
    const acceptees = reponses.filter((a) => a.fraction >= 100)
    if (acceptees.length === 0) throw new Error('réponse courte sans réponse à 100 %')
    return { ...base, type: 'REPONSE_COURTE', reponses: acceptees.slice(0, ECART_MAX).map((a) => ({ texte: a.texte, estCorrecte: true })) }
  }
  if (type === 'numerical') {
    const juste = reponses.find((a) => a.fraction >= 100)
    if (!juste) throw new Error('numérique sans réponse à 100 %')
    const tolerance = Number(juste.tolerance)
    return { ...base, type: 'NUMERIQUE', marge: Number.isFinite(tolerance) && tolerance > 0 ? tolerance : 0, reponses: [{ texte: juste.texte, estCorrecte: true }] }
  }
  throw new Error(`type Moodle « ${NOMS[type] ?? type} » pas encore pris en charge`)
}
