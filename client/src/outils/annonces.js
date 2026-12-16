// Annonces : configurées par les variables ADSENSE_CLIENT (« ca-pub-… ») et ADSENSE_EMPLACEMENT
// (l'identifiant du bloc d'annonces), lues au moment de construire le site. Sans elles : aucune annonce.
// Jamais d'annonce pendant une partie, une session en classe, un examen ni dans l'espace des professeurs :
// le script n'est chargé que par le gabarit des pages publiques.
const client = import.meta.env.ADSENSE_CLIENT ?? ''
export const ANNONCES = {
  client: /^ca-pub-\d{10,20}$/.test(client) ? client : null,
  emplacement: /^\d{6,20}$/.test(import.meta.env.ADSENSE_EMPLACEMENT ?? '') ? import.meta.env.ADSENSE_EMPLACEMENT : null,
}

let charge = false
export function chargerAnnonces() {
  if (!ANNONCES.client || charge) return
  charge = true
  const s = document.createElement('script')
  s.async = true
  s.crossOrigin = 'anonymous'
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ANNONCES.client}`
  document.head.appendChild(s)
}

// Les annonces écrites par l'administration (actives) : une seule requête par minute pour tout le site
let cache = null
export function lireAnnoncesSite() {
  if (!cache || Date.now() - cache.le > 60_000) {
    cache = { le: Date.now(), promesse: fetch('/api/v1/annonces').then((r) => (r.ok ? r.json() : [])).catch(() => []) }
  }
  return cache.promesse
}
// Après une modification dans l'administration
export function oublierAnnoncesSite() { cache = null }
