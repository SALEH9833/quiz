// importer des questions depuis un fichier Excel (.xlsx) ou CSV.
// Une ligne par question. Les colonnes (dans n'importe quel ordre, majuscules et accents sans importance) :
// Type (QCM, QCM multiple, Vrai/Faux, Réponse courte, Numérique, Ordre, Texte à trous, Sondage) | Question | Réponse A … Réponse F | Bonne(s) réponse(s) | Explication | Code | Secondes | Marge | Points
// La bibliothèque qui lit l'Excel n'est téléchargée qu'au moment de l'import (import()).
import { lireNombre } from './nombre.js'
import { compterTrous, reconstruire } from './trous.js'
import { lireMoodleXml } from './importMoodle.js'

export const MAX_QUESTIONS = 200
const LETTRES = 'ABCDEF'

const normaliser = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')

// Les noms de colonnes acceptés (déjà normalisés)
const ENTETES = {
  type: ['type', 'typedequestion'],
  enonce: ['question', 'enonce', 'intitule'],
  bonnes: ['bonnereponse', 'bonnesreponses', 'bonnesreponse', 'reponsecorrecte', 'reponsescorrectes', 'correcte', 'correctes', 'solution'],
  explication: ['explication', 'correction', 'commentaire'],
  code: ['code', 'extraitdecode', 'extraitcode'],
  temps: ['secondes', 'temps', 'duree', 'chrono', 'tempsensecondes'],
  marge: ['marge', 'margederreur', 'tolerance', 'ecart', 'precision'],
  bareme: ['points', 'point', 'bareme', 'pts', 'note'],
}
function colonneReponse(nom) {
  const m = /^(?:reponse|choix|proposition)([a-f]|[1-6])$/.exec(nom)
  if (!m) return null
  return /[a-f]/.test(m[1]) ? m[1].charCodeAt(0) - 97 : Number(m[1]) - 1
}

// Un CSV « à la française » (;) ou international (,), avec guillemets et retours à la ligne dans les cellules
export function lireCsv(texte) {
  const propre = texte.replace(/^\uFEFF/, '')
  const premiereLigne = propre.split(/\r?\n/, 1)[0]
  const sep = (premiereLigne.match(/;/g)?.length ?? 0) >= (premiereLigne.match(/,/g)?.length ?? 0) ? ';' : ','
  const lignes = []
  let ligne = []
  let cellule = ''
  let guillemets = false
  for (let i = 0; i < propre.length; i++) {
    const c = propre[i]
    if (guillemets) {
      if (c === '"' && propre[i + 1] === '"') { cellule += '"'; i++ }
      else if (c === '"') guillemets = false
      else cellule += c
    } else if (c === '"') guillemets = true
    else if (c === sep) { ligne.push(cellule); cellule = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && propre[i + 1] === '\n') i++
      ligne.push(cellule); lignes.push(ligne); ligne = []; cellule = ''
    } else cellule += c
  }
  if (cellule !== '' || ligne.length) { ligne.push(cellule); lignes.push(ligne) }
  return lignes
}

export async function lireFichier(fichier) {
  if (fichier.size > 5 * 1024 * 1024) throw new Error('Fichier trop lourd (5 Mo au plus)')
  if (/\.csv$/i.test(fichier.name)) return lireCsv(await fichier.text())
  if (/\.xlsx$/i.test(fichier.name)) {
    const { readSheet } = await import('read-excel-file/universal-single-thread')
    return readSheet(fichier)
  }
  if (/\.html?$/i.test(fichier.name)) return lireHtml(await fichier.text())
  throw new Error('Choisissez un fichier .xlsx (Excel), .csv, .html ou .json')
}

// Une page HTML (enregistrée depuis Word, Google Docs, un site, ou exportée ici) : le premier tableau
// qui a une colonne « Question ». On lit le texte nous-mêmes, sans jamais le donner au moteur HTML
// du navigateur : rien de la page n'est interprété (ni script, ni image, ni lien).
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }
function decoderEntites(texte) {
  return texte.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,8});/gi, (tout, nom) => {
    if (nom[0] === '#') {
      const code = nom[1] === 'x' || nom[1] === 'X' ? parseInt(nom.slice(2), 16) : parseInt(nom.slice(1), 10)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    }
    return ENTITES[nom.toLowerCase()] ?? tout
  })
}

// Le texte d'une cellule : <br> et </p> deviennent des retours à la ligne, les autres balises disparaissent
function texteCellule(html) {
  let sortie = ''
  let i = 0
  while (i < html.length) {
    const debut = html.indexOf('<', i)
    if (debut === -1) { sortie += html.slice(i); break }
    sortie += html.slice(i, debut)
    const fin = html.indexOf('>', debut)
    if (fin === -1) break
    const balise = html.slice(debut + 1, fin).trim().toLowerCase()
    if (balise.startsWith('br') || balise === '/p' || balise === '/div') sortie += '\n'
    i = fin + 1
  }
  return decoderEntites(sortie).replace(/\u00a0/g, ' ').replace(/[ \t\r]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim()
}

// Le contenu de chaque <balise …>…</balise> dans un morceau (sans expression régulière coûteuse)
function blocs(html, nom, alternative) {
  const bas = html.toLowerCase()
  const noms = alternative ? [nom, alternative] : [nom]
  const resultat = []
  let i = 0
  for (;;) {
    let debut = -1
    let quel = nom
    for (const n of noms) {
      let k = bas.indexOf(`<${n}`, i)
      while (k !== -1 && /[a-z0-9]/.test(bas[k + n.length + 1] ?? '')) k = bas.indexOf(`<${n}`, k + 1)
      if (k !== -1 && (debut === -1 || k < debut)) { debut = k; quel = n }
    }
    if (debut === -1) break
    const ouverture = bas.indexOf('>', debut)
    if (ouverture === -1) break
    let fin = bas.indexOf(`</${quel}`, ouverture)
    if (fin === -1) fin = bas.length
    resultat.push(html.slice(ouverture + 1, fin))
    i = fin + 1
  }
  return resultat
}

export function lireHtml(texte) {
  const page = String(texte)
  const tableaux = blocs(page, 'table')
  const lignesDe = (t) => blocs(t, 'tr').map((tr) => blocs(tr, 'td', 'th').map(texteCellule))
  const bon = tableaux.map(lignesDe).find((lignes) => lignes.some((l) => l.some((c) => normaliser(c) === 'question')))
  if (!bon) throw new Error('Aucun tableau avec une colonne « Question » dans cette page HTML (utilisez le modèle)')
  return bon
}

// Lit le fichier choisi (Excel, CSV ou JSON) et renvoie les questions prêtes et les erreurs
export async function analyser(fichier) {
  if (/\.xml$/i.test(fichier.name)) {
    if (fichier.size > 5 * 1024 * 1024) throw new Error('Fichier trop lourd (5 Mo au plus)')
    return convertirXml(await fichier.text())
  }
  if (/\.json$/i.test(fichier.name)) {
    if (fichier.size > 5 * 1024 * 1024) throw new Error('Fichier trop lourd (5 Mo au plus)')
    return convertirJson(await fichier.text())
  }
  return convertir(await lireFichier(fichier))
}

// Le nom des types tel qu'il est écrit dans les fichiers (Excel, CSV)
const LIBELLES = { QCM_UNIQUE: 'QCM', QCM_MULTIPLE: 'QCM multiple', VRAI_FAUX: 'Vrai/Faux', REPONSE_COURTE: 'Réponse courte', NUMERIQUE: 'Numérique', ORDRE: 'Ordre', TROUS: 'Texte à trous', SONDAGE: 'Sondage' }
const ENTETE = ['Type', 'Question', 'Réponse A', 'Réponse B', 'Réponse C', 'Réponse D', 'Réponse E', 'Réponse F', 'Bonne(s) réponse(s)', 'Explication', 'Code', 'Secondes', 'Marge', 'Points']

// Une question (format de l'application) en ligne de tableau, comme dans le modèle
function versLigne(q, { libelles = false } = {}) {
  const reponses = Array.isArray(q?.reponses) ? q.reponses : []
  const texteDe = (r) => (r && typeof r === 'object' ? String(r.texte ?? '') : String(r ?? ''))
  const bonnes = ['REPONSE_COURTE', 'NUMERIQUE', 'ORDRE', 'TROUS', 'SONDAGE'].includes(q?.type) ? '' : reponses.map((r, i) => (r?.estCorrecte ? LETTRES[i] : null)).filter(Boolean).join(',')
  const type = libelles ? (LIBELLES[q?.type] ?? '') : String(q?.type ?? '')
  // Texte à trous exporté : les mots reviennent entre crochets dans la question, pas de colonnes Réponse
  const trous = libelles && q?.type === 'TROUS'
  const enonce = trous ? reconstruire(q.enonce, reponses) : String(q?.enonce ?? '')
  return [type, enonce, ...Array.from({ length: 6 }, (_, i) => (trous || reponses[i] === undefined ? '' : texteDe(reponses[i]))),
    bonnes, String(q?.explication ?? ''), String(q?.extraitCode ?? ''), q?.temps == null ? '' : String(q.temps),
    q?.type === 'NUMERIQUE' && q?.marge != null ? String(q.marge) : '',
    q?.bareme == null ? '' : String(q.bareme).replace('.', ',')]
}

// Import JSON : { questions: [{ type, enonce, reponses: [{ texte, estCorrecte }], explication?, extraitCode?, image?, temps? }] }
// (ou directement la liste). Les questions passent par les mêmes vérifications qu'Excel.
export function convertirJson(texte) {
  let donnees
  try {
    donnees = JSON.parse(String(texte).replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('Fichier JSON illisible : vérifiez les virgules, les accolades et les guillemets')
  }
  const liste = Array.isArray(donnees) ? donnees : donnees?.questions
  if (!Array.isArray(liste)) throw new Error('Le fichier JSON doit contenir une liste « questions »')
  if (liste.length === 0) return { lignes: [] }
  const r = convertir([ENTETE, ...liste.map((q) => versLigne(q))])
  r.lignes.forEach((l) => {
    const q = liste[l.numero - 2]
    l.numero -= 1                                     // numéro de la question dans le fichier
    if (!l.question) return
    if (Array.isArray(q.reponses) && q.reponses.length > 6) { delete l.question; l.erreur = '6 réponses au plus'; return }
    if (typeof q.image === 'string' && q.image.trim()) l.question.image = q.image.trim()
  })
  return r
}

// Import Moodle XML : les questions lues passent par les mêmes vérifications qu'Excel ;
// celles d'un type que l'application n'a pas sont listées avec la raison
export function convertirXml(texte) {
  const { questions, ignorees } = lireMoodleXml(texte)
  const r = questions.length ? convertir([ENTETE, ...questions.map((x) => versLigne(x.question))]) : { lignes: [] }
  r.lignes.forEach((l) => { l.numero = questions[l.numero - 2].numero })   // numéro de la question dans le fichier Moodle
  r.lignes.push(...ignorees)
  r.lignes.sort((a, b) => a.numero - b.numero)
  return r
}

function typeDepuis(texte) {
  const t = normaliser(texte)
  if (!t) return null
  if (['vraifaux', 'vf', 'vraioufaux', 'truefalse'].includes(t)) return 'VRAI_FAUX'
  if (['qcmmultiple', 'multiple', 'plusieurs', 'qcmmultiples', 'choixmultiple'].includes(t)) return 'QCM_MULTIPLE'
  if (['qcm', 'qcmunique', 'unique', 'simple', 'choixunique'].includes(t)) return 'QCM_UNIQUE'
  if (['trous', 'texteatrous', 'textetrous', 'acompleter', 'completer', 'textecompleter'].includes(t)) return 'TROUS'
  if (['sondage', 'avis', 'vote', 'opinion'].includes(t)) return 'SONDAGE'
  if (['ordre', 'remettredanslordre', 'remettreenordre', 'ranger', 'classer', 'miseenordre'].includes(t)) return 'ORDRE'
  if (['numerique', 'nombre', 'numeric', 'valeur'].includes(t)) return 'NUMERIQUE'
  if (['reponsecourte', 'courte', 'texte', 'reponselibre', 'motcle', 'saisie'].includes(t)) return 'REPONSE_COURTE'
  return 'INCONNU'
}

// Transforme les lignes du fichier en questions prêtes à envoyer, ou en erreurs lisibles
// Renvoie { lignes: [{ numero, question?, erreur? }], erreurEntete? }
export function convertir(lignesFichier) {
  const lignes = lignesFichier.map((l) => l.map((c) => (c === null || c === undefined ? '' : String(c).trim())))
  const iEntete = lignes.findIndex((l) => l.some((c) => c !== ''))
  if (iEntete === -1) return { lignes: [], erreurEntete: 'Le fichier est vide' }
  const entete = lignes[iEntete].map(normaliser)
  const col = {}
  const reponses = []
  entete.forEach((nom, i) => {
    for (const [cle, noms] of Object.entries(ENTETES)) if (noms.includes(nom) && col[cle] === undefined) col[cle] = i
    const r = colonneReponse(nom)
    if (r !== null) reponses[r] = i
  })
  if (col.enonce === undefined) return { lignes: [], erreurEntete: 'Il manque la colonne « Question » (utilisez le modèle)' }
  if (reponses.filter((x) => x !== undefined).length < 2) return { lignes: [], erreurEntete: 'Il faut au moins les colonnes « Réponse A » et « Réponse B »' }
  if (col.bonnes === undefined) return { lignes: [], erreurEntete: 'Il manque la colonne « Bonne(s) réponse(s) »' }

  const resultat = []
  lignes.slice(iEntete + 1).forEach((l, k) => {
    const numero = iEntete + k + 2                    // le numéro de ligne affiché par Excel
    if (l.every((c) => c === '')) return
    const lire = (i) => (i === undefined ? '' : l[i] ?? '')
    try {
      const enonce = lire(col.enonce)
      if (!enonce) throw new Error('la question est vide')
      const textes = reponses.map((i) => lire(i)).filter((t, i) => i < 6)
      // Les réponses remplies, en gardant leur lettre (A, B, C…)
      const choix = []
      textes.forEach((t, i) => { if (t) choix.push({ lettre: LETTRES[i], texte: t }) })
      let type = typeDepuis(lire(col.type))
      if (!type && choix.length === 0 && compterTrous(enonce) > 0) type = 'TROUS'
      let bonnes
      let marge = null
      if (type === 'TROUS') {
        // Texte à trous : les mots à trouver sont entre crochets dans la colonne Question
        const n = compterTrous(enonce)
        if (n === 0) throw new Error('texte à trous : mettez les mots à trouver entre crochets, ex. « le port [443] »')
        if (n > 6) throw new Error('texte à trous : 6 trous au plus')
        choix.length = 0
        bonnes = []
      } else if (type === 'SONDAGE') {
        if (choix.length < 2) throw new Error('sondage : au moins 2 choix (Réponse A, B…)')
        bonnes = []
      } else if (type === 'NUMERIQUE') {
        // Numérique : Réponse A = la valeur attendue, colonne Marge facultative (0 = valeur exacte)
        if (choix.length !== 1 || choix[0].lettre !== 'A') throw new Error('numérique : seulement la valeur attendue, dans Réponse A')
        const valeur = lireNombre(choix[0].texte)
        if (valeur === null) throw new Error(`numérique : « ${choix[0].texte} » n'est pas un nombre`)
        const margeLue = lire(col.marge)
        marge = margeLue === '' ? 0 : lireNombre(margeLue)
        if (marge === null || marge < 0) throw new Error('numérique : la marge doit être un nombre positif ou nul')
        choix[0].texte = String(valeur)
        bonnes = ['A']
      } else if (type === 'ORDRE') {
        // Remettre dans l'ordre : Réponse A, B, C… sont les éléments, dans le bon ordre, sans trou
        if (choix.length < 2) throw new Error("remettre dans l'ordre : au moins 2 éléments (Réponse A, B…)")
        if (choix.some((c, i) => c.lettre !== LETTRES[i])) throw new Error("remettre dans l'ordre : les éléments se suivent, sans case vide (A, B, C…)")
        const formes = choix.map((c) => c.texte.toLowerCase())
        if (new Set(formes).size !== formes.length) throw new Error("remettre dans l'ordre : deux éléments sont identiques")
        bonnes = choix.map((c) => c.lettre)
      } else if (type === 'REPONSE_COURTE') {
        // Réponse courte : les réponses remplies sont les mots acceptés (la colonne des bonnes réponses est ignorée)
        if (choix.length < 1) throw new Error('réponse courte : au moins une réponse acceptée (colonne Réponse A)')
        if (choix.some((c) => c.texte.length > 100)) throw new Error('réponse courte : 100 caractères au plus par réponse acceptée')
        bonnes = choix.map((c) => c.lettre)
      } else {
        const bonnesBrut = lire(col.bonnes)
        const v = normaliser(bonnesBrut)
        if (v === 'vrai' || v === 'faux') {
          bonnes = choix.filter((c) => normaliser(c.texte) === v).map((c) => c.lettre)
          if (choix.length === 0) {
            choix.push({ lettre: 'A', texte: 'Vrai' }, { lettre: 'B', texte: 'Faux' })
            bonnes = [v === 'vrai' ? 'A' : 'B']
          }
        } else {
          bonnes = [...new Set(bonnesBrut.toUpperCase().split(/[\s,;/+&]+|(?<=[A-F])(?=[A-F])/).filter(Boolean))]
        }
        if (bonnes.length === 0) throw new Error('indiquez la bonne réponse (A, B…, « A,C » pour plusieurs, ou Vrai / Faux)')
        const inconnue = bonnes.find((b) => !choix.some((c) => c.lettre === b))
        if (inconnue) throw new Error(`la bonne réponse « ${inconnue} » ne correspond à aucune réponse remplie`)
        if (choix.length < 2) throw new Error('il faut au moins 2 réponses')

        if (type === 'INCONNU') throw new Error('type inconnu : QCM, QCM multiple, Vrai/Faux, Réponse courte, Numérique, Ordre, Texte à trous ou Sondage')
        if (!type) {
          const vraiFaux = choix.length === 2 && choix.map((c) => normaliser(c.texte)).sort().join() === 'faux,vrai'
          type = vraiFaux ? 'VRAI_FAUX' : bonnes.length > 1 ? 'QCM_MULTIPLE' : 'QCM_UNIQUE'
        }
        if (type === 'VRAI_FAUX' && (choix.length !== 2 || bonnes.length !== 1)) throw new Error('Vrai/Faux : 2 réponses, 1 seule bonne')
        if (type === 'QCM_UNIQUE' && bonnes.length !== 1) throw new Error('QCM : une seule bonne réponse (ou mettez le type « QCM multiple »)')
        if (type === 'QCM_MULTIPLE' && bonnes.length < 2) throw new Error('QCM multiple : au moins 2 bonnes réponses')
      }
      if (enonce.length > 1000) throw new Error('question trop longue (1000 caractères au plus)')
      if (choix.some((c) => c.texte.length > 300)) throw new Error('une réponse dépasse 300 caractères')
      // Le temps (facultatif) : 30 s si la case est vide
      const tempsLu = lire(col.temps)
      const temps = tempsLu === '' ? 30 : Number(tempsLu.replace(/\s*s(ec(ondes?)?)?$/i, ''))
      if (!Number.isInteger(temps) || temps < 5 || temps > 300) throw new Error('secondes : un nombre entier de 5 à 300')
      // Les points (facultatif) : 1 si la case est vide ; 1,5 ou 1.5 ; par quarts de point
      const baremeLu = String(lire(col.bareme)).trim()
      const bareme = baremeLu === '' ? null : lireNombre(baremeLu.replace(/\s*(pts?|points?)$/i, ''))
      if (baremeLu !== '' && (bareme === null || bareme < 0 || bareme > 100 || !Number.isInteger(bareme * 4))) throw new Error('points : un nombre de 0 à 100 (par quarts de point, ex. 1,5)')

      resultat.push({
        numero,
        question: {
          type,
          enonce,
          explication: lire(col.explication) || null,
          extraitCode: lire(col.code) || null,
          temps,
          ...(bareme === null ? {} : { bareme }),
          reponses: choix.map((c) => ({ texte: c.texte, estCorrecte: bonnes.includes(c.lettre) })),
          ...(type === 'NUMERIQUE' ? { marge } : {}),
        },
      })
    } catch (err) {
      resultat.push({ numero, erreur: err.message })
    }
  })
  return { lignes: resultat }
}

// Le modèle à remplir, avec un exemple par type
const MODELE = [
  ENTETE,
  ['QCM', 'Quel diagramme UML montre les acteurs et leurs actions ?', 'Diagramme de cas d’utilisation', 'Diagramme de classes', 'Diagramme de séquence', '', '', '', 'A', 'Il représente les fonctionnalités vues par les acteurs.', '', '30', ''],
  ['QCM multiple', 'Lesquels sont des diagrammes de comportement ?', 'Séquence', 'Activité', 'Classes', 'Composants', '', '', 'A,B', '', '', '45', ''],
  ['Vrai/Faux', 'Une classe abstraite peut être instanciée.', 'Vrai', 'Faux', '', '', '', '', 'Faux', 'On instancie seulement ses sous-classes.', '', '20', ''],
  ['Réponse courte', 'Dans Strategy, quelle classe garde une référence vers la stratégie ?', 'Context', 'Contexte', '', '', '', '', '', 'Le Context délègue le travail à la stratégie choisie.', '', '30', ''],
  ['Numérique', 'Combien vaut pi, à 0,01 près ?', '3,14', '', '', '', '', '', '', '', '', '30', '0,01'],
  ['Texte à trous', 'HTTPS utilise le port [443] et HTTP le port [80].', '', '', '', '', '', '', '', '', '', '30', ''],
  ['Sondage', 'Quel langage préférez-vous ?', 'JavaScript', 'Python', 'Java', '', '', '', '', '', '', '20', ''],
  ['Ordre', 'Les étapes d’un pentest, dans l’ordre', 'Reconnaissance', 'Scan', 'Exploitation', 'Rapport', '', '', '', '', '', '45', ''],
]

function telecharger(blob, nom) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Écrit un tableau (en-tête compris) en CSV ou en Excel et le télécharge
async function ecrireTableau(lignes, format, nom) {
  if (format === 'csv') {
    const echapper = (c) => (/[;"\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)
    const texte = lignes.map((l) => l.map(echapper).join(';')).join('\r\n')
    telecharger(new Blob(['\uFEFF' + texte], { type: 'text/csv;charset=utf-8' }), `${nom}.csv`)
    return
  }
  const { default: ecrireExcel } = await import('write-excel-file/browser')
  const cellules = lignes.map((l, i) => l.map((v) => (i === 0 ? { value: v, fontWeight: 'bold', backgroundColor: '#EEF6C4' } : { value: v, wrap: true })))
  const blob = await ecrireExcel(cellules, {
    columns: [14, 50, 26, 26, 26, 26, 18, 18, 18, 40, 30, 10, 10].map((width) => ({ width })),
    sheet: 'Questions',
    stickyRowsCount: 1,
  }).toBlob()
  telecharger(blob, `${nom}.xlsx`)
}

const EXEMPLE_JSON = {
  format: 'quiz-questions',
  version: 1,
  questions: [
    { type: 'QCM_UNIQUE', enonce: 'Quel diagramme UML montre les acteurs et leurs actions ?', temps: 30, explication: 'Il représente les fonctionnalités vues par les acteurs.',
      reponses: [{ texte: 'Diagramme de cas d’utilisation', estCorrecte: true }, { texte: 'Diagramme de classes', estCorrecte: false }, { texte: 'Diagramme de séquence', estCorrecte: false }] },
    { type: 'QCM_MULTIPLE', enonce: 'Lesquels sont des diagrammes de comportement ?', temps: 45,
      reponses: [{ texte: 'Séquence', estCorrecte: true }, { texte: 'Activité', estCorrecte: true }, { texte: 'Classes', estCorrecte: false }] },
    { type: 'VRAI_FAUX', enonce: 'Une classe abstraite peut être instanciée.', temps: 20,
      reponses: [{ texte: 'Vrai', estCorrecte: false }, { texte: 'Faux', estCorrecte: true }] },
    { type: 'REPONSE_COURTE', enonce: 'Dans Strategy, quelle classe garde une référence vers la stratégie ?', temps: 30,
      reponses: [{ texte: 'Context', estCorrecte: true }, { texte: 'Contexte', estCorrecte: true }] },
    { type: 'NUMERIQUE', enonce: 'Combien vaut pi, à 0,01 près ?', temps: 30, marge: 0.01,
      reponses: [{ texte: '3.14', estCorrecte: true }] },
    { type: 'ORDRE', enonce: 'Les étapes d’un pentest, dans l’ordre', temps: 45,
      reponses: ['Reconnaissance', 'Scan', 'Exploitation', 'Rapport'].map((texte) => ({ texte, estCorrecte: true })) },
    { type: 'TROUS', enonce: 'HTTPS utilise le port [443] et HTTP le port [80].', temps: 30 },
    { type: 'SONDAGE', enonce: 'Quel langage préférez-vous ?', temps: 20,
      reponses: ['JavaScript', 'Python', 'Java'].map((texte) => ({ texte, estCorrecte: false })) },
  ],
}

function telechargerJson(donnees, nom) {
  telecharger(new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' }), `${nom}.json`)
}

// Un tableau HTML simple : il s'ouvre dans un navigateur ou Word, s'imprime, et se réimporte ici
function telechargerHtml(lignes, nom, titre) {
  const echapper = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const corps = lignes.map((l, i) => `<tr>${l.map((c) => (i === 0 ? `<th>${echapper(c)}</th>` : `<td>${echapper(c).replace(/\n/g, '<br>')}</td>`)).join('')}</tr>`).join('\n')
  const page = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>${echapper(titre)}</title>
<style>body{font-family:system-ui,sans-serif;margin:2rem}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:.4rem .5rem;vertical-align:top;text-align:left}th{background:#eef6c4}</style>
</head><body><h1>${echapper(titre)}</h1><table>
${corps}
</table></body></html>`
  telecharger(new Blob([page], { type: 'text/html;charset=utf-8' }), `${nom}.html`)
}

export async function telechargerModele(format) {
  if (format === 'json') return telechargerJson(EXEMPLE_JSON, 'modele-questions')
  if (format === 'html') return telechargerHtml(MODELE, 'modele-questions', 'Modèle de questions')
  return ecrireTableau(MODELE, format, 'modele-questions')
}

// Exporte les questions d'un quiz (dans l'ordre affiché) : le fichier se réimporte tel quel
export async function exporterQuestions(titre, questions, format) {
  const nom = 'questions-' + (String(titre).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'quiz')
  if (format === 'json') {
    return telechargerJson({
      format: 'quiz-questions',
      version: 1,
      titre,
      questions: questions.map((q) => ({
        type: q.type,
        enonce: q.type === 'TROUS' ? reconstruire(q.enonce, q.reponses) : q.enonce,
        temps: q.temps,
        bareme: q.bareme ?? 1,
        ...(q.type === 'NUMERIQUE' ? { marge: q.marge ?? 0 } : {}),
        explication: q.explication || undefined,
        extraitCode: q.extraitCode || undefined,
        image: q.image || undefined,
        ...(q.type === 'TROUS' ? {} : { reponses: q.reponses.map((r) => ({ texte: r.texte, estCorrecte: r.estCorrecte })) }),
      })),
    }, nom)
  }
  const lignes = [ENTETE, ...questions.map((q) => versLigne(q, { libelles: true }))]
  if (format === 'html') return telechargerHtml(lignes, nom, titre)
  return ecrireTableau(lignes, format, nom)
}
