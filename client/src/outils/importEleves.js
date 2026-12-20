// Importer une liste d'élèves (Excel ou CSV) : une ligne par élève, colonnes Prénom, Nom, E-mail
// (dans n'importe quel ordre ; majuscules et accents sans importance). Le nom est facultatif.
import { lireFichier } from './importQuestions.js'

export const MAX_ELEVES = 200
const normaliser = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const ENTETES = {
  prenom: ['prenom', 'firstname', 'prenoms'],
  nom: ['nom', 'nomdefamille', 'lastname', 'name'],
  email: ['email', 'mail', 'courriel', 'adresseemail', 'adressemail', 'emailaddress', 'adressecourriel'],
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Les lignes du fichier → { eleves: [{ numero, prenom, nom, email }], erreurs: [{ numero, erreur }] }
export function convertirEleves(lignesFichier) {
  const lignes = lignesFichier.map((l) => l.map((c) => (c === null || c === undefined ? '' : String(c).trim())))
  const indexEntete = lignes.findIndex((l) => l.some((c) => ENTETES.email.includes(normaliser(c))))
  if (indexEntete === -1) return { eleves: [], erreurs: [], erreurEntete: 'Aucune colonne « E-mail » : utilisez le modèle (Prénom, Nom, E-mail)' }
  const col = {}
  lignes[indexEntete].forEach((c, i) => {
    for (const [cle, noms] of Object.entries(ENTETES)) if (col[cle] === undefined && noms.includes(normaliser(c))) col[cle] = i
  })
  if (col.prenom === undefined) return { eleves: [], erreurs: [], erreurEntete: 'Aucune colonne « Prénom » : utilisez le modèle (Prénom, Nom, E-mail)' }
  const eleves = []
  const erreurs = []
  const vus = new Set()
  lignes.slice(indexEntete + 1).forEach((l, i) => {
    const numero = indexEntete + i + 2
    const lire = (k) => (col[k] === undefined ? '' : l[col[k]] ?? '')
    const prenom = lire('prenom')
    const nom = lire('nom')
    const email = lire('email').toLowerCase()
    if (!prenom && !nom && !email) return                    // ligne vide
    if (!prenom) erreurs.push({ numero, erreur: 'prénom manquant' })
    else if (!EMAIL.test(email)) erreurs.push({ numero, erreur: `adresse e-mail invalide${email ? ` (${email})` : ''}` })
    else if (vus.has(email)) erreurs.push({ numero, erreur: `${email} est déjà plus haut dans la liste` })
    else { vus.add(email); eleves.push({ numero, prenom, nom, email }) }
  })
  return { eleves, erreurs }
}

export async function analyserEleves(fichier) {
  return convertirEleves(await lireFichier(fichier))
}

// Le modèle à remplir (CSV, s'ouvre dans Excel)
export function telechargerModeleEleves() {
  const texte = '\uFEFFPrénom;Nom;E-mail\nAmina;Benali;amina.benali@exemple.com\nYanis;Haddad;yanis.haddad@exemple.com\n'
  const url = URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'modele-eleves.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
