// La langue de l'interface : français (par défaut), anglais ou arabe (écrit de droite à gauche).
// Le texte reste écrit en français dans le code : t('Se connecter') cherche sa traduction dans le
// dictionnaire de la langue choisie (src/langues/en.js, ar.js) et garde le français s'il n'y en a pas.
// La langue est lue dès le chargement (public/preferences.js a déjà posé lang et dir sur <html>).

export const LANGUES = {
  fr: { nom: 'Français', locale: 'fr-FR', dir: 'ltr' },
  en: { nom: 'English', locale: 'en-GB', dir: 'ltr' },
  ar: { nom: 'العربية', locale: 'ar-MA', dir: 'rtl' },   // ar-MA : chiffres 0-9, comme sur les claviers du Maroc
}

function lireLangue() {
  try {
    // ?langue=en ou ar dans l'adresse (lien partagé, moteur de recherche) : prioritaire, et retenue
    const demandee = new URLSearchParams(window.location.search).get('langue')
    if (demandee && LANGUES[demandee]) { localStorage.setItem('langue', demandee); return demandee }
    const choisie = localStorage.getItem('langue')
    if (choisie && LANGUES[choisie]) return choisie
  } catch { /* stockage bloqué : français */ }
  return 'fr'
}

export const LANGUE = lireLangue()
export const LOCALE = LANGUES[LANGUE].locale
export const RTL = LANGUES[LANGUE].dir === 'rtl'

const DICTIONNAIRES = {
  en: () => import('../langues/en.js'),
  ar: () => import('../langues/ar.js'),
}
let dico = {}

// À attendre avant d'afficher l'application (main.jsx)
export async function chargerLangue() {
  document.documentElement.lang = LANGUE
  document.documentElement.dir = LANGUES[LANGUE].dir
  if (DICTIONNAIRES[LANGUE]) {
    try { dico = (await DICTIONNAIRES[LANGUE]()).default } catch { dico = {} }
  }
}

// Change de langue : retenue sur cet appareil, puis la page se recharge dans la nouvelle langue
export function changerLangue(langue) {
  if (!LANGUES[langue] || langue === LANGUE) return
  try { localStorage.setItem('langue', langue) } catch { /* rien */ }
  window.location.reload()
}

const remplir = (texte, valeurs) => (valeurs
  ? texte.replace(/\{(\w+)\}/g, (tout, nom) => (valeurs[nom] ?? tout))
  : texte)

// t('Bonjour {nom}', { nom }) : la traduction, avec les valeurs placées.
// Un même mot qui se traduit de deux façons prend un contexte après « | » : t('Moyen|avis').
export function t(texte, valeurs) {
  const traduction = dico[texte]
  return remplir(typeof traduction === 'string' ? traduction : texte.split('|')[0], valeurs)
}

const REGLES = new Intl.PluralRules(LOCALE)
const NOMBRE = new Intl.NumberFormat(LOCALE)

// Le mot qui suit un nombre : forme(3, 'question') → « questions ». En français, 0 et 1 sont au singulier.
// Dans un dictionnaire, l'entrée peut donner chaque forme : { one: 'question', other: 'questions' } ;
// en arabe : zero, one, two, few, many, other.
export function forme(nombre, singulier, pluriel = /[sxz]$/.test(singulier) ? singulier : `${singulier}s`) {
  const traduction = dico[singulier]
  if (traduction && typeof traduction === 'object') {
    const cas = REGLES.select(nombre)
    return traduction[cas] ?? traduction.other ?? singulier
  }
  if (typeof traduction === 'string') return traduction
  return Math.abs(nombre) >= 2 ? pluriel : singulier
}

// « 3 questions »
export function pluriel(nombre, singulier, pluriel) {
  return `${NOMBRE.format(nombre)} ${forme(nombre, singulier, pluriel)}`
}

// « 3 / 5 » qui reste dans ce sens en arabe (sinon il s'afficherait « 5 / 3 ») : isolé de gauche à droite
export function fraction(a, b) {
  return `\u2066${a} / ${b}\u2069`
}
