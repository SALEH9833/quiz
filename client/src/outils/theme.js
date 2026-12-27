// Le thème : clair, sombre, ou automatique (comme l'appareil). Le choix est retenu sur cet appareil.
// public/preferences.js l'applique avant le premier affichage ; ce fichier le change et suit l'appareil.

export const THEMES = ['auto', 'clair', 'sombre']
const sombreAppareil = window.matchMedia?.('(prefers-color-scheme: dark)')

export function themeChoisi() {
  try {
    const t = localStorage.getItem('theme')
    return THEMES.includes(t) ? t : 'auto'
  } catch { return 'auto' }
}

function appliquer(choix) {
  const sombre = choix === 'sombre' || (choix === 'auto' && sombreAppareil?.matches)
  document.documentElement.dataset.theme = sombre ? 'sombre' : 'clair'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sombre ? '#17110c' : '#f4efe6')
}

export function changerTheme(choix) {
  if (!THEMES.includes(choix)) return
  try { localStorage.setItem('theme', choix) } catch { /* rien */ }
  appliquer(choix)
  window.dispatchEvent(new Event('theme'))
}

// En automatique, le site change avec l'appareil (passage au mode sombre le soir, par exemple)
export function suivreTheme() {
  appliquer(themeChoisi())
  sombreAppareil?.addEventListener?.('change', () => { if (themeChoisi() === 'auto') appliquer('auto') })
}
