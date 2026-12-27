import { useEffect, useState } from 'react'
import { Icone } from './Icone.jsx'
import { LANGUE, LANGUES, changerLangue, t } from '../outils/langue.js'
import { changerTheme, themeChoisi } from '../outils/theme.js'

const THEMES = [
  { valeur: 'auto', icone: 'themeAuto', libelle: t('Automatique') },
  { valeur: 'clair', icone: 'soleil', libelle: t('Clair') },
  { valeur: 'sombre', icone: 'lune', libelle: t('Sombre') },
]

function useTheme() {
  const [theme, setTheme] = useState(themeChoisi)
  useEffect(() => {
    const suivre = () => setTheme(themeChoisi())
    window.addEventListener('theme', suivre)
    return () => window.removeEventListener('theme', suivre)
  }, [])
  return theme
}

// La langue : une liste, chaque langue écrite dans sa propre langue
export function ChoixLangue({ compact = false }) {
  return (
    <label className={`choix-langue${compact ? ' compact' : ''}`}>
      <Icone nom="langue" taille={compact ? 18 : 16} />
      <span className="visuellement-cache">{t('Langue')}</span>
      <select value={LANGUE} onChange={(e) => changerLangue(e.target.value)}>
        {Object.entries(LANGUES).map(([code, l]) => (
          <option key={code} value={code} lang={code}>{compact ? code.toUpperCase() : l.nom}</option>
        ))}
      </select>
    </label>
  )
}

// Le thème : trois boutons (automatique, clair, sombre)
export function ChoixTheme() {
  const theme = useTheme()
  return (
    <div className="choix-theme" role="radiogroup" aria-label={t('Thème')}>
      {THEMES.map((x) => (
        <button key={x.valeur} type="button" role="radio" aria-checked={theme === x.valeur} title={x.libelle}
          className={theme === x.valeur ? 'actif' : ''} onClick={() => changerTheme(x.valeur)}>
          <Icone nom={x.icone} taille={16} />
          <span className="visuellement-cache">{x.libelle}</span>
        </button>
      ))}
    </div>
  )
}

// En-tête : un seul bouton qui passe du clair au sombre (l'automatique se choisit dans le menu ou le pied de page)
export function BoutonTheme() {
  const theme = useTheme()
  const sombre = theme === 'sombre' || (theme === 'auto' && document.documentElement.dataset.theme === 'sombre')
  return (
    <button type="button" className="bouton-theme" onClick={() => changerTheme(sombre ? 'clair' : 'sombre')}
      aria-label={sombre ? t('Passer au thème clair') : t('Passer au thème sombre')} title={sombre ? t('Thème clair') : t('Thème sombre')}>
      <Icone nom={sombre ? 'soleil' : 'lune'} taille={18} />
    </button>
  )
}

// Langue et thème ensemble : menu du téléphone, pied de page, barre latérale des espaces
export function ChoixPreferences() {
  return (
    <div className="choix-preferences">
      <ChoixLangue />
      <ChoixTheme />
    </div>
  )
}
