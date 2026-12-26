// Fait tourner le code d'un terminal de cours dans le bac à sable (public/bac-a-sable.html) : un cadre isolé,
// caché, partagé par tous les terminaux de la page. Une exécution trop longue (boucle infinie) détruit le cadre,
// un nouveau est créé à la demande suivante.

// Le bac à sable arrête lui-même un programme trop long (10 s) ; ces délais, un peu plus longs, sont une sécurité
// si le cadre ne répond plus du tout
const DELAI_EXECUTION = 15000
const DELAI_CHARGEMENT = 100000    // la première fois, Python se télécharge (une dizaine de Mo)

let cadre = null
let pret = null
const attentes = new Map()

function creerCadre() {
  cadre = document.createElement('iframe')
  cadre.src = '/bac-a-sable.html'
  cadre.title = 'Bac à sable des exercices'
  cadre.setAttribute('sandbox', 'allow-scripts')      // sans allow-same-origin : isolé de la page et du compte
  cadre.setAttribute('aria-hidden', 'true')
  cadre.tabIndex = -1
  cadre.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden'
  const moi = cadre
  pret = new Promise((ok) => {
    const ecouter = (e) => {
      if (e.source === moi.contentWindow && e.data?.type === 'pret') { window.removeEventListener('message', ecouter); ok() }
    }
    window.addEventListener('message', ecouter)
  })
  document.body.appendChild(cadre)
}

function detruireCadre() {
  cadre?.remove()
  cadre = null
  pret = null
}

window.addEventListener('message', (e) => {
  if (!cadre || e.source !== cadre.contentWindow || !e.data?.id) return
  const attente = attentes.get(e.data.id)
  if (!attente) return
  if (e.data.type === 'chargement') { attente.etat?.(e.data.message); attente.relancer(DELAI_CHARGEMENT); return }
  if (e.data.type === 'demarre') { attente.etat?.(null); attente.relancer(DELAI_EXECUTION); return }
  if (e.data.type === 'resultat') { attente.fin(); attente.ok({ sortie: e.data.sortie ?? '', erreur: e.data.erreur ?? null, tableaux: e.data.tableaux ?? null }) }
})

let compteur = 0
// langage : 'js', 'python' ou 'sql' ; base : le SQL qui crée les tables (pour 'sql') ; etat(message) : pendant le chargement
export async function executer({ langage, code, base = '', etat }) {
  if (!cadre) creerCadre()
  await pret
  const id = `x${++compteur}-${Date.now()}`
  return new Promise((ok) => {
    let minuterie = null
    const fin = () => { clearTimeout(minuterie); attentes.delete(id) }
    const relancer = (delai) => {
      clearTimeout(minuterie)
      minuterie = setTimeout(() => {
        fin()
        detruireCadre()
        ok({ sortie: '', erreur: delai === DELAI_CHARGEMENT ? 'Le chargement a pris trop de temps : vérifiez la connexion et réessayez.'
          : 'Arrêté au bout de 10 secondes : le programme tourne peut-être en boucle sans fin.', tableaux: null })
      }, delai)
    }
    attentes.set(id, { ok, fin, relancer, etat })
    relancer(DELAI_CHARGEMENT)
    cadre.contentWindow.postMessage({ id, langage, code, base }, '*')
  })
}
