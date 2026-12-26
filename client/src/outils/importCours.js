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

  // Une ligne « TITRE : … » en tête (comme dans nos fichiers d'exemple) donne le titre du cours
  const enTete = lignes.findIndex((l) => l.trim())
  if (enTete >= 0 && /^titre\s*:/i.test(lignes[enTete])) {
    titre = lignes[enTete].replace(/^titre\s*:\s*/i, '').trim()
    lignes.splice(enTete, 1)
  }

  // Quelle ligne ouvre un chapitre ? On ignore ce qui est dans un bloc de code
  const dansCode = []
  let code = false
  for (const l of lignes) { if (/^```/.test(l.trim())) code = !code; dansCode.push(code) }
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
    return { ...decouperEnChapitres(lignes.join('\n')), titre }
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
    if (c.contenu.length > CHAPITRE_MAX) {
      avertissements.push(`Chapitre ${i + 1} « ${c.titre} » : trop long, coupé à ${CHAPITRE_MAX.toLocaleString('fr-FR')} caractères.`)
      c.contenu = c.contenu.slice(0, CHAPITRE_MAX)
    }
    c.niveau = niveauPropose(c.titre, i, chapitres.length)
  }
  let contenu = intro
  if (contenu.length > INTRO_MAX) {
    avertissements.push('Introduction trop longue : coupée.')
    contenu = contenu.slice(0, INTRO_MAX)
  }
  return { titre, contenu, chapitres, avertissements }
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
// On ne garde que le texte et la structure (titres, listes, code, citations, gras) : aucune balise,
// aucun script ni style ne passe. Le résultat est relu comme le reste par ContenuCours.
export function texteDuHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script, style, noscript, iframe, object, embed, svg, nav, footer, form').forEach((n) => n.remove())
  const titre = (doc.querySelector('h1')?.textContent || doc.title || '').trim().replace(/\s+/g, ' ')
  const sortie = []
  const enLigne = (noeud) => {
    let t = ''
    for (const n of noeud.childNodes) {
      if (n.nodeType === 3) t += n.textContent.replace(/\s+/g, ' ')
      else if (n.nodeType === 1) {
        const tag = n.tagName
        if (tag === 'BR') t += '\n'
        else if (tag === 'STRONG' || tag === 'B') { const x = enLigne(n).trim(); if (x) t += `**${x}**` }
        else if (tag === 'CODE') t += `\`${n.textContent}\``
        else if (tag === 'A') { const x = enLigne(n).trim(); const href = n.getAttribute('href') ?? ''; t += /^https?:\/\//.test(href) && href !== x ? `${x} (${href})` : x }
        else if (tag === 'IMG') { if (n.alt) t += `[image : ${n.alt}]` }
        else t += enLigne(n)
      }
    }
    return t
  }
  const bloc = (noeud) => {
    for (const n of noeud.children) {
      const tag = n.tagName
      if (/^H[1-6]$/.test(tag)) {
        const niveau = Math.min(Number(tag[1]), 3)
        const t = n.textContent.trim().replace(/\s+/g, ' ')
        if (t) sortie.push(`${'#'.repeat(niveau)} ${t}`, '')
      } else if (tag === 'P') {
        const t = enLigne(n).trim()
        if (t) sortie.push(t, '')
      } else if (tag === 'PRE') {
        sortie.push('```', n.textContent.replace(/\n+$/, ''), '```', '')
      } else if (tag === 'UL' || tag === 'OL') {
        let k = 0
        for (const li of n.children) {
          if (li.tagName !== 'LI') continue
          const t = enLigne(li).trim().replace(/\n+/g, ' ')
          if (t) sortie.push(tag === 'OL' ? `${++k}. ${t}` : `- ${t}`)
        }
        sortie.push('')
      } else if (tag === 'BLOCKQUOTE') {
        const t = enLigne(n).trim()
        if (t) sortie.push(...t.split('\n').map((l) => `> ${l.trim()}`), '')
      } else if (tag === 'TABLE') {
        for (const tr of n.querySelectorAll('tr')) {
          const cases = [...tr.children].map((c) => c.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean)
          if (cases.length) sortie.push(`- ${cases.join(' | ')}`)
        }
        sortie.push('')
      } else if (tag === 'HR') {
        sortie.push('')
      } else if (n.children.length) {
        // div, section, article, main… : on regarde dedans ; du texte nu dans une div devient un paragraphe
        const direct = [...n.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).map((c) => c.textContent.trim()).join(' ')
        if (direct) sortie.push(direct.replace(/\s+/g, ' '), '')
        bloc(n)
      } else {
        const t = enLigne(n).trim()
        if (t) sortie.push(t, '')
      }
    }
  }
  bloc(doc.body)
  // Le grand titre de la page sert de titre au cours : on le garde une seule fois
  return { texte: sortie.join('\n').replace(/\n{3,}/g, '\n\n').trim(), titre }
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
