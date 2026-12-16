import { useEffect } from 'react'

// Le titre de l'onglet (et des résultats de recherche) : « À propos · Quiz »
export function useTitre(titre) {
  useEffect(() => {
    const avant = document.title
    document.title = titre ? `${titre} · Quiz` : 'Quiz'
    return () => { document.title = avant }
  }, [titre])
}
