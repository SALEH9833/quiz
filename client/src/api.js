// Le seul endroit qui parle au serveur : toutes les pages passent par ici.
// Les cookies httpOnly (session, partie) sont envoyés automatiquement : même origine grâce au proxy Vite.
import { LANGUE } from './outils/langue.js'

const BASE = '/api/v1'
export const SESSION_EXPIREE = 'quiz:session-expiree'
// Le réseau : « hors ligne » quand le serveur est injoignable, « en ligne » dès qu'il répond (bandeau de reconnexion)
export const RESEAU = 'quiz:reseau'
const signalerReseau = (enLigne) => window.dispatchEvent(new CustomEvent(RESEAU, { detail: { enLigne } }))

export class ErreurApi extends Error {
  constructor(statut, message, code) {
    super(message)
    this.name = 'ErreurApi'
    this.statut = statut // 0 = serveur injoignable
    this.code = code     // facultatif : un cas précis signalé par le serveur (ex. « EXCLU »)
  }
}

async function requete(methode, chemin, corps, { signal } = {}) {
  const options = { method: methode, credentials: 'same-origin', signal, headers: { 'X-Langue': LANGUE } }
  if (corps instanceof Blob) {
    // Un fichier (une image) : envoyé tel quel, avec son type
    options.headers['Content-Type'] = corps.type
    options.body = corps
  } else if (corps !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(corps)
  }

  let reponse
  try {
    reponse = await fetch(BASE + chemin, options)
  } catch (err) {
    if (err.name === 'AbortError') throw err // la page a été quittée : pas une vraie erreur
    signalerReseau(false)
    throw new ErreurApi(0, 'Serveur injoignable : vérifiez votre connexion')
  }

  // Une réponse d'un intermédiaire (502, 503 sans notre JSON) ne compte pas comme un retour du serveur
  const intermediaire = reponse.status >= 502 && reponse.status <= 504 && !reponse.headers.get('content-type')?.includes('json')
  signalerReseau(!intermediaire)
  if (reponse.status === 204) return null
  const donnees = await reponse.json().catch(() => null)
  if (!reponse.ok) {
    // Notre serveur renvoie toujours { erreur: "message lisible" }.
    // Une erreur 5xx SANS ce JSON vient d'un intermédiaire (proxy, hébergeur) : Express ne répond pas.
    if (!donnees && reponse.status >= 500) {
      throw new ErreurApi(0, 'Le serveur ne répond pas. Réessayez dans un instant.')
    }
    // 401 : la session a expiré (30 min sans activité) : on prévient l'application, qui déconnecte
    if (reponse.status === 401 && !chemin.startsWith('/comptes/')) window.dispatchEvent(new Event(SESSION_EXPIREE))
    throw new ErreurApi(reponse.status, donnees?.erreur ?? `Erreur ${reponse.status}`, donnees?.code)
  }
  return donnees
}

export const api = {
  get: (chemin, options) => requete('GET', chemin, undefined, options),
  post: (chemin, corps, options) => requete('POST', chemin, corps, options),
  patch: (chemin, corps, options) => requete('PATCH', chemin, corps, options),
  put: (chemin, corps, options) => requete('PUT', chemin, corps, options),
  supprimer: (chemin, options) => requete('DELETE', chemin, undefined, options),
}

// Construit "?niveau=FACILE&page=2" en ignorant les valeurs vides
export function parametres(objet) {
  const recherche = new URLSearchParams()
  for (const [cle, valeur] of Object.entries(objet)) {
    if (valeur !== undefined && valeur !== null && valeur !== '') recherche.set(cle, valeur)
  }
  const texte = recherche.toString()
  return texte ? `?${texte}` : ''
}
