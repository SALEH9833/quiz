import { LOCALE } from './langue.js'
// Importer un cours depuis un fichier (PDF, texte, Markdown, HTML) ou un texte collé, et le découper en chapitres.
// Tout se passe dans le navigateur : le fichier n'est pas envoyé au serveur, seul le texte obtenu l'est.
//
// Le découpage : chaque grand titre (« # Titre » en texte, <h1> en HTML, gros caractères en PDF) ouvre un
// chapitre ; ce qui vient avant devient l'introduction. Sans grand titre, on coupe aux « ## » ou aux lignes
// « Chapitre 2 : … ». Les niveaux sont proposés (facile, puis moyen, puis difficile) : le professeur les vérifie.

export const CHAPITRES_MAX = 30
export const CHAPITRE_MAX = 20000
export const INTRO_MAX = 30000
export const FORMATS_COURS = '.pdf,.txt,.md,.markdown,.html,.htm'

const LIGNE_CHAPITRE = /^\s*(?:chapitre|partie|le[çc]on|module)\s+([0-9ivxlc]+)\s*[:.\-–—]?\s*(.*)$/i

// Un fichier → { titre, contenu (introduction), chapitres: [{ titre, niveau, contenu }], avertissements }
export async function lireFichierCours(fichier) {
  const nom = fichier.name.toLowerCase()
  if (fichier.size > 15 * 1024 * 1024) throw new Error('Fichier trop lourd : 15 Mo au plus')
  let texte
  let titre = ''
  if (nom.endsWith('.pdf')) {
    texte = await texteDuPdf(fichier)
  } else if (nom.endsWith('.html') || nom.endsWith('.htm')) {
    const html = await fichier.text()
    ;({ texte, titre } = texteDuHtml(html))
  } else if (/\.(txt|md|markdown)$/.test(nom)) {
    texte = await fichier.text()
  } else {
    throw new Error('Format non pris en charge : PDF, texte (.txt, .md) ou HTML')
  }
  const resultat = decouperEnChapitres(texte)
  return { ...resultat, titre: titre || resultat.titre || fichier.name.replace(/\.[^.]+$/, '') }
}

// Le texte d'un cours (avec # Titre) → introduction + chapitres
export function decouperEnChapitres(texteBrut) {
  const texte = String(texteBrut ?? '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ')
  const lignes = texte.split('\n')
  const avertissements = []
  let titre = ''

  // En tête, des lignes « TITRE : … », « RÉSUMÉ : … », « DOMAINE : … », « MODULE : … », « NIVEAU : … »
  // (comme dans les cours prêts à importer) remplissent les champs du cours
  const infos = {}
  while (lignes.length) {
    const l = lignes[0].trim()
    const m = l.match(/^(titre|r[ée]sum[ée]|domaine|module|niveau)\s*:\s*(.+)$/i)
    if (!l && Object.keys(infos).length === 0) { lignes.shift(); continue }
    if (!m) break
    const cle = m[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    infos[cle] = m[2].trim()
    lignes.shift()
  }
  if (infos.titre) titre = infos.titre

  // Quelle ligne ouvre un chapitre ? On ignore ce qui est dans un bloc de code
  // (ni dans une boîte « ::: » : un commentaire Python « # … » dans un terminal n'est pas un titre de chapitre)
  const dansCode = []
  let code = false
  let boite = false
  for (const l of lignes) {
    const t = l.trim()
    if (/^```/.test(t)) code = !code
    else if (!code && !boite && /^:::\s*[a-zA-Zéèà]+/.test(t)) boite = true
    else if (!code && boite && /^:::\s*$/.test(t)) { dansCode.push(true); boite = false; continue }
    dansCode.push(code || boite)
  }
  const indices = (test) => lignes.map((l, i) => (!dansCode[i] && test(l) ? i : -1)).filter((i) => i >= 0)
  let coupures = indices((l) => /^#\s+\S/.test(l))
  let niveauTitre = 1
  if (coupures.length === 0) { coupures = indices((l) => /^##\s+\S/.test(l)); niveauTitre = 2 }
  if (coupures.length < 2) {
    const parMot = indices((l) => LIGNE_CHAPITRE.test(l))
    if (parMot.length >= 2) { coupures = parMot; niveauTitre = 0 }
  }
  // Un grand titre tout en haut, suivi d'un court texte sans sous-titre : c'est le titre du cours
  // (et son introduction), les chapitres sont en dessous
  const enHaut = niveauTitre === 1 && coupures.length >= 1 && !lignes.slice(0, coupures[0]).some((l) => l.trim())
  const sousLePremier = enHaut ? lignes.slice(coupures[0] + 1, coupures[1] ?? lignes.length) : []
  if (enHaut && (coupures.length === 1 || (sousLePremier.join('\n').trim().length < 600 && !sousLePremier.some((l) => /^##\s/.test(l))))) {
    titre ||= lignes[coupures[0]].replace(/^#\s+/, '').trim()
    lignes[coupures[0]] = ''
    const entete = Object.entries(infos).filter(([k]) => k !== 'titre').map(([k, v]) => `${k} : ${v}`)
    return { ...decouperEnChapitres([...entete, ...lignes].join('\n')), titre }
  }

  const titreDe = (ligne) => {
    if (niveauTitre === 0) {
      const m = ligne.match(LIGNE_CHAPITRE)
      return (m[2] || ligne).trim()
    }
    return ligne.replace(/^#{1,2}\s+/, '').trim()
  }
  const intro = (coupures.length ? lignes.slice(0, coupures[0]) : lignes).join('\n').trim()
  let chapitres = coupures.map((debut, k) => {
    const fin = coupures[k + 1] ?? lignes.length
    let corps = lignes.slice(debut + 1, fin)
    // Les sous-titres remontent d'un cran : « ## » d'un chapitre devient son titre de partie
    if (niveauTitre === 1) corps = corps.map((l, j) => (dansCode[debut + 1 + j] ? l : l.replace(/^##(#?)\s/, '#$1 ')))
    return { titre: titreDe(lignes[debut]).slice(0, 120) || `Chapitre ${k + 1}`, niveau: '', contenu: corps.join('\n').trim() }
  })

  if (chapitres.length > CHAPITRES_MAX) {
    avertissements.push(`${chapitres.length} chapitres trouvés : les derniers sont regroupés dans le chapitre ${CHAPITRES_MAX}.`)
    const reste = chapitres.slice(CHAPITRES_MAX - 1)
    chapitres = [...chapitres.slice(0, CHAPITRES_MAX - 1), {
      titre: reste[0].titre, niveau: '', contenu: reste.map((c, i) => (i === 0 ? c.contenu : `# ${c.titre}\n\n${c.contenu}`)).join('\n\n'),
    }]
  }
  for (const [i, c] of chapitres.entries()) {
    if (c.titre.length < 2) c.titre = `Chapitre ${i + 1}`
    // « Niveau : Moyen » juste sous le titre d'un chapitre : son niveau
    const niveauEcrit = c.contenu.match(/^\s*niveau\s*:\s*(facile|moyen|difficile)\s*(?:\n|$)/i)
    if (niveauEcrit) { c.niveauEcrit = niveauEcrit[1].toUpperCase(); c.contenu = c.contenu.slice(niveauEcrit[0].length).trim() }
    if (c.contenu.length > CHAPITRE_MAX) {
      avertissements.push(`Chapitre ${i + 1} « ${c.titre} » : trop long, coupé à ${CHAPITRE_MAX.toLocaleString(LOCALE)} caractères.`)
      c.contenu = c.contenu.slice(0, CHAPITRE_MAX)
    }
    c.niveau = c.niveauEcrit ?? niveauPropose(c.titre, i, chapitres.length)
    delete c.niveauEcrit
  }
  let contenu = intro
  if (contenu.length > INTRO_MAX) {
    avertissements.push('Introduction trop longue : coupée.')
    contenu = contenu.slice(0, INTRO_MAX)
  }
  const niveau = /^(facile|moyen|difficile)$/i.test(infos.niveau ?? '') ? infos.niveau.toUpperCase() : ''
  return { titre, contenu, chapitres, avertissements, resume: (infos.resume ?? '').slice(0, 300), domaine: infos.domaine ?? '', module: (infos.module ?? '').slice(0, 60), niveau }
}

// Le niveau d'un chapitre : écrit dans son titre (« débutant », « avancé »…), sinon par tiers du cours
function niveauPropose(titre, i, total) {
  if (/facile|d[ée]butant|bases?\b|introduction|d[ée]couverte/i.test(titre)) return 'FACILE'
  if (/difficile|avanc[ée]|expert|approfondi/i.test(titre)) return 'DIFFICILE'
  if (/moyen|interm[ée]diaire/i.test(titre)) return 'MOYEN'
  if (total < 3) return 'FACILE'
  return i < total / 3 ? 'FACILE' : i < (2 * total) / 3 ? 'MOYEN' : 'DIFFICILE'
}

// ---------- HTML → texte du cours ----------
// Lu comme du texte, sans jamais créer de page HTML : on suit les balises une à une et on ne garde que le
// texte et la structure (titres, paragraphes, listes, code, citations, gras). Aucun script, style ni
// attribut ne passe ; le résultat est relu comme le reste par ContenuCours, qui n'affiche que du texte.
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à',
  acirc: 'â', ccedil: 'ç', ugrave: 'ù', ucirc: 'û', icirc: 'î', ocirc: 'ô', euml: 'ë', iuml: 'ï', laquo: '«', raquo: '»',
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', ndash: '–', mdash: '—', oelig: 'œ', Eacute: 'É', Agrave: 'À', copy: '©' }
const decoder = (t) => t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, e) => {
  if (e[0] === '#') {
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
    return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ''
  }
  return ENTITES[e] ?? tout
})
const IGNOREES = new Set(['script', 'style', 'noscript', 'iframe', 'object', 'embed', 'svg', 'nav', 'footer', 'form', 'head', 'template', 'select', 'button'])
const BLOCS = new Set(['p', 'div', 'section', 'article', 'main', 'header', 'aside', 'li', 'tr', 'blockquote', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'table', 'hr', 'figure', 'figcaption', 'dl', 'dt', 'dd'])

export function texteDuHtml(html) {
  const source = String(html ?? '')
  const titreBrut = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''
  const sortie = []
  let ligne = ''
  let ignore = 0               // dans un script, un style… : on saute
  let pre = 0                  // dans un bloc de code : on garde les espaces et les retours à la ligne
  const pileListes = []        // 'ul' ou 'ol' (avec le compteur)
  let enTete = ''              // '# ', '## '… ou '> ' : préfixe du bloc en cours
  let cellules = 0
  const finirLigne = () => {
    const t = ligne.replace(/[ \t]+/g, ' ').trim()
    if (t) {
      sortie.push(enTete + t)
      if (!enTete.startsWith('- ') && !/^\d+\. /.test(enTete)) sortie.push('')   // les éléments d'une liste restent collés
    }
    ligne = ''
  }
  // commentaire et <!doctype> (sautés) | balise | texte | « < » tout seul
  const balise = /<!--[\s\S]*?(?:-->|$)|<[!?][^>]*>|<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|([^<]+)|(<)/g
  let m
  while ((m = balise.exec(source))) {
    const [tout, nom, attributs, texte, chevron] = m
    if (nom === undefined && texte === undefined && !chevron) continue
    if (texte !== undefined || chevron) {
      if (ignore) continue
      const t = decoder(texte ?? chevron)
      ligne += pre ? t : t.replace(/\s+/g, ' ')
      continue
    }
    const tag = nom.toLowerCase()
    const fermante = tout[1] === '/'
    if (IGNOREES.has(tag)) {
      if (!/\/\s*>$/.test(tout)) ignore = Math.max(0, ignore + (fermante ? -1 : 1))
      continue
    }
    if (ignore) continue
    if (tag === 'br') { if (pre) ligne += '\n'; else { finirLigne() } continue }
    if (tag === 'strong' || tag === 'b') { if (!pre) ligne += '**'; continue }
    if (tag === 'code' && !pre) { ligne += '`'; continue }
    if ((tag === 'td' || tag === 'th') && !fermante) { cellules++; if (cellules > 1) ligne += ' | '; continue }
    if (tag === 'img' && !fermante) { const alt = attributs.match(/\balt\s*=\s*["']([^"']*)["']/i)?.[1]; if (alt) ligne += `[image : ${decoder(alt)}]`; continue }
    if (!BLOCS.has(tag)) continue
    // Un bloc commence ou finit : la ligne en cours est terminée
    if (tag === 'pre') {
      if (!fermante) { finirLigne(); pre++; enTete = '' }
      else { pre = Math.max(0, pre - 1); sortie.push('```', ligne.replace(/^\n+|\n+$/g, ''), '```', ''); ligne = '' }
      continue
    }
    if (pre) continue
    finirLigne()
    if (/^h[1-6]$/.test(tag)) {
      if (fermante) { enTete = ''; sortie.push('') } else enTete = `${'#'.repeat(Math.min(Number(tag[1]), 3))} `
    } else if (tag === 'ul' || tag === 'ol') {
      if (fermante) { pileListes.pop(); if (!pileListes.length) sortie.push('') } else pileListes.push({ tag, n: 0 })
    } else if (tag === 'li') {
      const liste = pileListes.at(-1)
      enTete = fermante ? '' : liste?.tag === 'ol' ? `${++liste.n}. ` : '- '
    } else if (tag === 'blockquote') {
      enTete = fermante ? '' : '> '
      if (fermante) sortie.push('')
    } else if (tag === 'tr') {
      enTete = fermante ? '' : '- '
      cellules = 0
    } else if ((tag === 'p' || tag === 'table') && fermante) {
      sortie.push('')
    }
  }
  finirLigne()
  const texte = sortie.join('\n').replace(/\*\*\s*\*\*/g, '').replace(/\n{3,}/g, '\n\n').trim()
  const premierTitre = texte.match(/^# (.+)$/m)?.[1]
  const titre = decoder(premierTitre || titreBrut).replace(/\s+/g, ' ').trim()
  return { texte, titre }
}

// ---------- PDF → texte du cours ----------
// pdf.js (chargé seulement quand on importe un PDF) donne les morceaux de texte de chaque page avec
// leur position et leur taille. On refait les lignes ; les lignes en gros caractères deviennent des titres.
export async function texteDuPdf(fichier) {
  const pdfjs = await import('pdfjs-dist')
  const { default: travailleur } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = travailleur
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()), isEvalSupported: false }).promise
  const lignes = []
  for (let p = 1; p <= Math.min(pdf.numPages, 300); p++) {
    const page = await pdf.getPage(p)
    const { items } = await page.getTextContent()
    let ligne = null
    for (const it of items) {
      if (!('str' in it)) continue
      const y = Math.round(it.transform[5])
      const taille = Math.round(Math.abs(it.transform[3]) || it.height || 0)
      if (!ligne || Math.abs(ligne.y - y) > Math.max(2, taille * 0.4)) {
        if (ligne) lignes.push(ligne)
        ligne = { y, taille, texte: '', page: p }
      }
      ligne.texte += it.str
      ligne.taille = Math.max(ligne.taille, taille)
      if (it.hasEOL) { lignes.push(ligne); ligne = null }
    }
    if (ligne) lignes.push(ligne)
    lignes.push({ y: 0, taille: 0, texte: '', page: p, finPage: true })
  }
  return lignesPdfEnTexte(lignes)
}

// Les lignes d'un PDF (texte + taille de caractères) → texte du cours, avec # et ## pour les gros caractères.
// Séparée de pdf.js pour pouvoir être testée.
export function lignesPdfEnTexte(lignes) {
  const pleines = lignes.filter((l) => l.texte.trim())
  // La taille la plus fréquente, c'est le texte normal
  const compte = new Map()
  for (const l of pleines) compte.set(l.taille, (compte.get(l.taille) ?? 0) + l.texte.length)
  const normale = [...compte.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12
  // Les numéros de page seuls et les en-têtes répétés sur chaque page : on les enlève
  const repetees = new Map()
  for (const l of pleines) repetees.set(l.texte.trim(), (repetees.get(l.texte.trim()) ?? 0) + 1)
  const pages = new Set(pleines.map((l) => l.page)).size
  const sortie = []
  let paragraphe = []
  const finirParagraphe = () => { if (paragraphe.length) { sortie.push(paragraphe.join(' ').replace(/\s+/g, ' ').trim(), ''); paragraphe = [] } }
  for (const l of lignes) {
    const t = l.texte.replace(/\s+/g, ' ').trim()
    if (l.finPage) continue
    if (!t) { finirParagraphe(); continue }
    if (/^\d{1,4}$/.test(t) || (pages >= 3 && (repetees.get(t) ?? 0) >= Math.max(3, pages * 0.6) && t.length < 80)) continue
    const rapport = l.taille / normale
    if (rapport >= 1.6 && t.length <= 120) { finirParagraphe(); sortie.push(`# ${t}`, ''); continue }
    if (rapport >= 1.2 && t.length <= 120) { finirParagraphe(); sortie.push(`## ${t}`, ''); continue }
    if (/^[•●▪◦\-–]\s*/.test(t)) { finirParagraphe(); sortie.push(`- ${t.replace(/^[•●▪◦\-–]\s*/, '')}`); continue }
    paragraphe.push(t)
    if (/[.!?:]$/.test(t) && t.length < 60) finirParagraphe()
  }
  finirParagraphe()
  return sortie.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
