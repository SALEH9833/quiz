import { formaterPoints, noteSur20 } from './note.js'
import { LOCALE } from './langue.js'
// Export d'une liste de parties en CSV, Excel ou PDF, dans l'ordre affiché à l'écran.
// Excel et PDF utilisent des bibliothèques lourdes : elles ne sont téléchargées qu'au clic (import()).

// Pour un export qui regroupe plusieurs quiz : la catégorie et le quiz en tête de chaque ligne
export const LIBELLES_TYPE = { QUIZ: 'Quiz en ligne', EXAMEN: 'Examen', SESSION: 'Session en direct' }
const COLONNES_GROUPE = [
  { titre: 'Catégorie', valeur: (p) => p.categorie, largeur: 18 },
  { titre: 'Quiz', valeur: (p) => p.quiz, largeur: 30 },
  { titre: 'Type', valeur: (p) => LIBELLES_TYPE[p.type] ?? '', largeur: 16 },
]

const COLONNES_PARTIE = [
  { titre: 'N°', valeur: (p, i) => i + 1, largeur: 6 },
  { titre: 'Joueur', valeur: (p) => p.joueur, largeur: 22 },
  { titre: 'Compte', valeur: (p) => (p.invite ? 'Invité' : 'Inscrit'), largeur: 10 },
  { titre: 'Score', valeur: (p) => p.score, largeur: 9 },
  { titre: 'Bonnes réponses', valeur: (p) => p.bonnesReponses, largeur: 16 },
  { titre: 'Questions', valeur: (p) => p.nombreQuestions, largeur: 11 },
  { titre: 'Réussite (%)', valeur: (p) => (p.nombreQuestions ? Math.round((p.bonnesReponses / p.nombreQuestions) * 100) : 0), largeur: 13 },
  // Le barème : les points des questions justes, sur le total du quiz, et la note sur 20
  { titre: 'Points', valeur: (p) => (p.pointsTotal == null ? '' : `${formaterPoints(p.pointsObtenus)} / ${formaterPoints(p.pointsTotal)}`), largeur: 11 },
  { titre: 'Note /20', valeur: (p) => noteSur20(p.pointsObtenus, p.pointsTotal) ?? '', largeur: 10 },
  { titre: 'Durée (s)', valeur: (p) => p.dureeSecondes, largeur: 10 },
  { titre: 'Date', valeur: (p) => new Date(p.termineeLe), largeur: 18 },
]

// Pour un examen : le statut de l'élève et ses écarts signalés
const COLONNES_EXAMEN = [
  { titre: 'Statut', valeur: (p) => p.statut, largeur: 12 },
  { titre: 'Écarts signalés', valeur: (p) => p.incidents || 'aucun', largeur: 40 },
]

const colonnes = (groupe, examen) => [
  ...(groupe ? COLONNES_GROUPE : []),
  ...(examen ? COLONNES_PARTIE.filter((c) => c.titre !== 'Compte') : COLONNES_PARTIE),
  ...(examen ? COLONNES_EXAMEN : []),
]

const dateFr = (d) => d.toLocaleString(LOCALE, { dateStyle: 'short', timeStyle: 'short' })

// « Les bases de JavaScript » → « les-bases-de-javascript »
function nomDeFichier(titre, extension) {
  const slug = titre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const jour = new Date().toISOString().slice(0, 10)
  return `rapport-${slug || 'quiz'}-${jour}.${extension}`
}

function telecharger(blob, nom) {
  const url = URL.createObjectURL(blob)
  const lien = Object.assign(document.createElement('a'), { href: url, download: nom })
  document.body.append(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Sécurité : une cellule qui commence par = + - @ serait exécutée comme une formule par Excel
// (injection CSV). On la préfixe d'une apostrophe pour qu'elle reste du texte.
const sansFormule = (texte) => (/^[=+\-@\t\r]/.test(texte) ? `'${texte}` : texte)

// Dans un CSV, une date « 10/12/2026 18:51 » est convertie par Excel en date… dans une colonne trop étroite,
// d'où « ######## ». Écrite « le 10/12/2026 à 18:51 », elle reste un texte lisible.
const dateCsv = (d) => `le ${d.toLocaleDateString(LOCALE)} à ${d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}`

export function exporterCsv(parties, titreQuiz, { groupe = false, examen = false } = {}) {
  const COLONNES = colonnes(groupe, examen)
  const cellule = (v) => {
    if (typeof v === 'number') return String(v)        // les nombres restent des nombres dans Excel
    const texte = v instanceof Date ? dateCsv(v) : String(v)
    return `"${sansFormule(texte).replaceAll('"', '""')}"`
  }
  const lignes = [
    COLONNES.map((c) => cellule(c.titre)).join(';'),
    ...parties.map((p, i) => COLONNES.map((c) => cellule(c.valeur(p, i))).join(';')),
  ]
  // BOM + point-virgule : Excel en français ouvre le fichier avec les accents et les bonnes colonnes
  telecharger(new Blob(['﻿' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' }), nomDeFichier(titreQuiz, 'csv'))
}

export async function exporterExcel(parties, titreQuiz, { groupe = false, examen = false } = {}) {
  const COLONNES = colonnes(groupe, examen)
  const { default: ecrireExcel } = await import('write-excel-file/browser')
  const entete = COLONNES.map((c) => ({ value: c.titre, fontWeight: 'bold', backgroundColor: '#EEF6C4' }))
  const lignes = parties.map((p, i) => COLONNES.map((c) => {
    const v = c.valeur(p, i)
    if (v instanceof Date) return { value: v, type: Date, format: 'dd/mm/yyyy hh:mm', width: 18 }
    return { value: typeof v === 'string' ? sansFormule(v) : v }
  }))
  const blob = await ecrireExcel([entete, ...lignes], {
    columns: COLONNES.map((c) => ({ width: c.largeur })),
    sheet: 'Rapport',
    stickyRowsCount: 1,
  }).toBlob()
  telecharger(blob, nomDeFichier(titreQuiz, 'xlsx'))
}

export async function exporterPdf(parties, titreQuiz, ordre, { groupe = false, examen = false } = {}) {
  const COLONNES = colonnes(groupe, examen)
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(46, 33, 24)
  doc.text(`Rapport : ${titreQuiz}`, 14, 16)
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(122, 102, 85)
  doc.text(`${parties.length} partie(s) · trié par ${ordre} · exporté le ${dateFr(new Date())}`, 14, 23)
  autoTable(doc, {
    startY: 28,
    head: [COLONNES.map((c) => c.titre)],
    body: parties.map((p, i) => COLONNES.map((c) => {
      const v = c.valeur(p, i)
      return v instanceof Date ? dateFr(v) : String(v)
    })),
    styles: { font: 'helvetica', fontSize: groupe || examen ? 8 : 9, cellPadding: 2.2, textColor: [46, 33, 24] },
    headStyles: { fillColor: [58, 39, 25], textColor: [251, 247, 239] },
    alternateRowStyles: { fillColor: [244, 239, 230] },
    margin: { left: 14, right: 14 },
  })
  doc.save(nomDeFichier(titreQuiz, 'pdf'))
}
