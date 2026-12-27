import { useEffect, useState } from 'react'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'
import { activerNouvelleVersion, estIOS, installer, peutInstaller } from '../outils/pwa.js'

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
