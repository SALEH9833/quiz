// Le retour, comme dans une application : on revient à la page d'où l'on vient, au même endroit.
// - On note les pages visitées dans cet onglet, par position dans l'historique (history.state.idx de React Router).
// - On garde la position de défilement de chaque page, et on la remet au retour (bouton du site,
//   du navigateur ou du téléphone), même si la page met un moment à charger ses données.

const CLE_PAGES = 'quiz.historique'
const MAX = 60
let pages = {}
let positions = {}
let cleActuelle = null
try { pages = JSON.parse(sessionStorage.getItem(CLE_PAGES)) ?? {} } catch { pages = {} }

const idx = () => window.history.state?.idx ?? 0
const adresse = (l) => `${l.pathname}${l.search}${l.hash}`

function noter(location) {
  const i = idx()
  pages[i] = adresse(location)
  // On ne garde que les pages proches (un historique très long ne remplit pas la mémoire de l'onglet)
  for (const k of Object.keys(pages)) if (Number(k) > i + 1 || Number(k) < i - MAX) delete pages[k]
  try { sessionStorage.setItem(CLE_PAGES, JSON.stringify(pages)) } catch { /* stockage refusé : tant pis */ }
}

// La page juste avant celle-ci dans l'onglet (adresse complète, avec les filtres), ou null
export function pagePrecedente() {
  return pages[idx() - 1] ?? null
}

// Remet la position notée, en réessayant tant que la page n'est pas assez haute (données en chargement)
let restauration = null
function remettre(y) {
  clearInterval(restauration)
  if (!y) return
  const debut = Date.now()
  const arreter = () => { clearInterval(restauration); window.removeEventListener('wheel', arreter); window.removeEventListener('touchstart', arreter) }
  window.addEventListener('wheel', arreter, { passive: true, once: true })
  window.addEventListener('touchstart', arreter, { passive: true, once: true })
  restauration = setInterval(() => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    if (max >= y - 2 || Date.now() - debut > 3000) {
      window.scrollTo({ top: Math.min(y, max), behavior: 'instant' })
      arreter()
    }
  }, 50)
}

// À appeler une fois, avec le routeur de l'application
export function suivreNavigation(routeur) {
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
  noter(routeur.state.location)
  cleActuelle = routeur.state.location.key
  let enAttente = false
  window.addEventListener('scroll', () => {
    if (enAttente) return
    enAttente = true
    requestAnimationFrame(() => { enAttente = false; if (cleActuelle) positions[cleActuelle] = window.scrollY })
  }, { passive: true })
  routeur.subscribe((etat) => {
    if (etat.location.key === cleActuelle) return
    cleActuelle = etat.location.key
    noter(etat.location)
    if (etat.historyAction === 'POP') remettre(positions[cleActuelle])
  })
}

// Le nom à afficher pour une page du site (lien « retour »)
const NOMS = [
  [/^\/$/, 'Accueil'],
  [/^\/cours\/?$/, 'Cours'],
  [/^\/cours\/[^/]+$/, 'Le cours'],
  [/^\/prof\/([^/?#]+)/, (m) => decodeURIComponent(m[1])],
  [/^\/quiz\/[^/]+$/, 'Fiche du quiz'],
  [/^\/classement/, 'Classements'],
  [/^\/annonces/, 'Annonces'],
  [/^\/profil\/abonnements/, 'Abonnements'],
  [/^\/createur\/abonnements/, 'Abonnements'],
  [/^\/createur\/cours\/?$/, 'Mes cours'],
  [/^\/createur\/?$/, 'Mes quiz'],
  [/^\/createur\/examens\/?$/, 'Examens'],
  [/^\/createur\/sessions\/?$/, 'Sessions'],
  [/^\/createur\/classes\/?$/, 'Mes classes'],
  [/^\/admin\/quiz\/?$/, 'Quiz à valider'],
  [/^\/profil\/?$/, 'Mon espace'],
]
export function nomDePage(adresseComplete) {
  const chemin = adresseComplete.split(/[?#]/)[0]
  for (const [motif, nom] of NOMS) {
    const m = chemin.match(motif)
    if (m) return typeof nom === 'function' ? nom(m) : nom
  }
  return 'Retour'
}

// Une page d'où l'on ne revient pas par la flèche (partie finie, formulaire déjà envoyé, connexion)
const SANS_RETOUR = [/^\/partie\//, /^\/jouer\//, /^\/connexion/, /^\/inscription/, /\/nouveau$/, /^\/rejoindre/, /^\/bienvenue\//, /^\/activer\//, /^\/reinitialiser\//]
export const retourPossible = (adresseComplete) => Boolean(adresseComplete) && !SANS_RETOUR.some((r) => r.test(adresseComplete.split(/[?#]/)[0]))
