import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'

// Charge une route GET et suit son état.
//   const { donnees, erreur, chargement, recharger } = useApi('/categories')
// chemin = null : ne rien charger (ex. en attendant un paramètre).
// Si l'utilisateur quitte la page, la requête est annulée.
export function useApi(chemin) {
  const [version, setVersion] = useState(0)
  const cle = chemin === null ? null : `${chemin}#${version}`
  const [resultat, setResultat] = useState({ cle: null, donnees: null, erreur: null })

  useEffect(() => {
    if (chemin === null) return
    const controleur = new AbortController()
    api.get(chemin, { signal: controleur.signal })
      .then((donnees) => setResultat({ cle, donnees, erreur: null }))
      .catch((erreur) => {
        if (erreur.name !== 'AbortError') setResultat({ cle, donnees: null, erreur })
      })
    return () => controleur.abort()
  }, [chemin, cle])

  const recharger = useCallback(() => setVersion((v) => v + 1), [])
  const aJour = resultat.cle === cle
  return {
    donnees: aJour ? resultat.donnees : null,
    erreur: aJour ? resultat.erreur : null,
    chargement: cle !== null && !aJour,
    recharger,
  }
}
