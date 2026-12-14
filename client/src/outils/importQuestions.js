// importer des questions depuis un fichier Excel (.xlsx) ou CSV.
// Une ligne par question. Les colonnes (dans n'importe quel ordre, majuscules et accents sans importance) :
// Type | Question | Réponse A … Réponse F | Bonne(s) réponse(s) | Explication | Code | Secondes
// La bibliothèque qui lit l'Excel n'est téléchargée qu'au moment de l'import (import()).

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
  throw new Error('Choisissez un fichier .xlsx (Excel) ou .csv')
}

function typeDepuis(texte) {
  const t = normaliser(texte)
  if (!t) return null
  if (['vraifaux', 'vf', 'vraioufaux', 'truefalse'].includes(t)) return 'VRAI_FAUX'
  if (['qcmmultiple', 'multiple', 'plusieurs', 'qcmmultiples', 'choixmultiple'].includes(t)) return 'QCM_MULTIPLE'
  if (['qcm', 'qcmunique', 'unique', 'simple', 'choixunique'].includes(t)) return 'QCM_UNIQUE'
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
      const bonnesBrut = lire(col.bonnes)
      let bonnes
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

      let type = typeDepuis(lire(col.type))
      if (type === 'INCONNU') throw new Error('type inconnu : QCM, QCM multiple ou Vrai/Faux')
      if (!type) {
        const vraiFaux = choix.length === 2 && choix.map((c) => normaliser(c.texte)).sort().join() === 'faux,vrai'
        type = vraiFaux ? 'VRAI_FAUX' : bonnes.length > 1 ? 'QCM_MULTIPLE' : 'QCM_UNIQUE'
      }
      if (type === 'VRAI_FAUX' && (choix.length !== 2 || bonnes.length !== 1)) throw new Error('Vrai/Faux : 2 réponses, 1 seule bonne')
      if (type === 'QCM_UNIQUE' && bonnes.length !== 1) throw new Error('QCM : une seule bonne réponse (ou mettez le type « QCM multiple »)')
      if (type === 'QCM_MULTIPLE' && bonnes.length < 2) throw new Error('QCM multiple : au moins 2 bonnes réponses')
      if (enonce.length > 1000) throw new Error('question trop longue (1000 caractères au plus)')
      if (choix.some((c) => c.texte.length > 300)) throw new Error('une réponse dépasse 300 caractères')
      // Le temps (facultatif) : 30 s si la case est vide
      const tempsLu = lire(col.temps)
      const temps = tempsLu === '' ? 30 : Number(tempsLu.replace(/\s*s(ec(ondes?)?)?$/i, ''))
      if (!Number.isInteger(temps) || temps < 5 || temps > 300) throw new Error('secondes : un nombre entier de 5 à 300')

      resultat.push({
        numero,
        question: {
          type,
          enonce,
          explication: lire(col.explication) || null,
          extraitCode: lire(col.code) || null,
          temps,
          reponses: choix.map((c) => ({ texte: c.texte, estCorrecte: bonnes.includes(c.lettre) })),
        },
      })
    } catch (err) {
      resultat.push({ numero, erreur: err.message })
    }
  })
  return { lignes: resultat }
}

// Le modèle à remplir, avec trois exemples (un par type)
const MODELE = [
  ['Type', 'Question', 'Réponse A', 'Réponse B', 'Réponse C', 'Réponse D', 'Réponse E', 'Réponse F', 'Bonne(s) réponse(s)', 'Explication', 'Code', 'Secondes'],
  ['QCM', 'Quel diagramme UML montre les acteurs et leurs actions ?', 'Diagramme de cas d’utilisation', 'Diagramme de classes', 'Diagramme de séquence', '', '', '', 'A', 'Il représente les fonctionnalités vues par les acteurs.', '', '30'],
  ['QCM multiple', 'Lesquels sont des diagrammes de comportement ?', 'Séquence', 'Activité', 'Classes', 'Composants', '', '', 'A,B', '', '', '45'],
  ['Vrai/Faux', 'Une classe abstraite peut être instanciée.', 'Vrai', 'Faux', '', '', '', '', 'Faux', 'On instancie seulement ses sous-classes.', '', '20'],
]

function telecharger(blob, nom) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function telechargerModele(format) {
  if (format === 'csv') {
    const echapper = (c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)
    const texte = MODELE.map((l) => l.map(echapper).join(';')).join('\r\n')
    telecharger(new Blob(['\uFEFF' + texte], { type: 'text/csv;charset=utf-8' }), 'modele-questions.csv')
    return
  }
  const { default: ecrireExcel } = await import('write-excel-file/browser')
  const lignes = MODELE.map((l, i) => l.map((v) => (i === 0 ? { value: v, fontWeight: 'bold', backgroundColor: '#EEF6C4' } : { value: v })))
  const blob = await ecrireExcel(lignes, {
    columns: [12, 50, 26, 26, 26, 26, 18, 18, 18, 40, 30].map((width) => ({ width })),
    sheet: 'Questions',
    stickyRowsCount: 1,
  }).toBlob()
  telecharger(blob, 'modele-questions.xlsx')
}
