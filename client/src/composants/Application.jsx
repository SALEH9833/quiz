import { useEffect, useState } from 'react'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'
import { activerNouvelleVersion, estIOS, installer, peutInstaller } from '../outils/pwa.js'

// Pas de suggestion pendant une partie, une session en direct ou un examen surveillé
const SANS_SUGGESTION = /^\/(partie|jouer|rejoindre|examen)(\/|$)/
const CLE_IGNOREE = 'installation-ignoree'
const dejaIgnoree = () => { try { return sessionStorage.getItem(CLE_IGNOREE) === '1' } catch { return false } }

// Après une mise en ligne : « Nouvelle version disponible · Recharger » (l'application installée se met à jour)
export function BandeauMiseAJour() {
  const [sw, setSw] = useState(null)
  useEffect(() => {
    const suivre = (e) => setSw(e.detail)
    window.addEventListener('maj-disponible', suivre)
    return () => window.removeEventListener('maj-disponible', suivre)
  }, [])
  if (!sw) return null
  return (
    <div className="bandeau-maj" role="status">
      <Icone nom="etoile" taille={18} />
      <span>{t('Nouvelle version disponible')}</span>
      <button type="button" className="bouton bouton-pilule bouton-citron bouton-petit" onClick={() => activerNouvelleVersion(sw)}>{t('Recharger')}</button>
      <button type="button" className="bouton-icone" aria-label={t('Plus tard')} onClick={() => setSw(null)}><Icone nom="faux" taille={16} /></button>
    </div>
  )
}

// « Installer l'application » : la fenêtre du navigateur (Android, ordinateur), ou l'aide « Partager » sur iPhone
export function BoutonInstaller({ className = '' }) {
  const [possible, setPossible] = useState(peutInstaller)
  const [aideIOS, setAideIOS] = useState(false)
  useEffect(() => {
    const suivre = () => setPossible(peutInstaller())
    window.addEventListener('installable', suivre)
    return () => window.removeEventListener('installable', suivre)
  }, [])
  if (!possible) return null

  async function cliquer() {
    if (estIOS()) { setAideIOS((x) => !x); return }
    await installer()
  }

  return (
    <div className={`installer ${className}`}>
      <button type="button" className="bouton bouton-pilule bouton-secondaire bouton-petit" onClick={cliquer} aria-expanded={estIOS() ? aideIOS : undefined}>
        <Icone nom="telecharger" taille={16} />{' '}{t('Installer l’application')}
      </button>
      {aideIOS && (
        <p className="aide installer-aide">
          {t('Sur iPhone et iPad : dans Safari, touchez le bouton Partager, puis « Sur l’écran d’accueil ».')}
        </p>
      )}
    </div>
  )
}

// À chaque visite depuis le navigateur : « Installer l'application ? » en bas de l'écran.
// La croix la cache jusqu'à la prochaine visite ; rien une fois l'application installée.
export function SuggestionInstallation({ routeur }) {
  const [possible, setPossible] = useState(peutInstaller)
  const [ignoree, setIgnoree] = useState(dejaIgnoree)
  const [visible, setVisible] = useState(false)
  const [chemin, setChemin] = useState(() => routeur.state.location.pathname)
  const [aideIOS, setAideIOS] = useState(false)

  useEffect(() => {
    const suivre = () => setPossible(peutInstaller())
    window.addEventListener('installable', suivre)
    const arreter = routeur.subscribe((etat) => setChemin(etat.location.pathname))
    const minuterie = setTimeout(() => setVisible(true), 2500)   // laisser la page s'afficher d'abord
    return () => { window.removeEventListener('installable', suivre); arreter(); clearTimeout(minuterie) }
  }, [routeur])

  if (!possible || ignoree || !visible || SANS_SUGGESTION.test(chemin)) return null

  function fermer() {
    try { sessionStorage.setItem(CLE_IGNOREE, '1') } catch { /* navigation privée */ }
    setIgnoree(true)
  }

  async function installerMaintenant() {
    if (estIOS()) { setAideIOS(true); return }
    const resultat = await installer()
    if (resultat === false) fermer()
  }

  return (
    <div className="suggestion-installation" role="dialog" aria-labelledby="titre-installation">
      <img src="/icones/icone-192.png" alt="" width="44" height="44" />
      <div className="suggestion-installation-texte">
        <strong id="titre-installation">{t('Installer l’application Quiz')}</strong>
        <span>
          {aideIOS
            ? t('Dans Safari, touchez le bouton Partager, puis « Sur l’écran d’accueil ».')
            : t('Accès direct depuis votre écran d’accueil, même hors connexion.')}
        </span>
      </div>
      {!aideIOS && (
        <button type="button" className="bouton bouton-pilule bouton-citron bouton-petit" onClick={installerMaintenant}>
          <Icone nom="telecharger" taille={16} />{' '}{t('Installer')}
        </button>
      )}
      <button type="button" className="bouton-icone" aria-label={t('Fermer')} onClick={fermer}><Icone nom="faux" taille={18} /></button>
    </div>
  )
}
