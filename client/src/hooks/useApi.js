import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'

// Charge une route GET et suit son état.
//   const { donnees, erreur, chargement, recharger } = useApi('/categories')
// chemin = null : ne rien charger (ex. en attendant un paramètre).
// Si l'utilisateur quitte la page, la requête est annulée.
// Pendant recharger(), « donnees » garde l'ancienne valeur et « chargement » vaut true.
export function useApi(chemin) {
  const [version, setVersion] = useState(0)
  const cle = chemin === null ? null : `${chemin}#${version}`
  const [resultat, setResultat] = useState({ cle: null, chemin: null, donnees: null, erreur: null })

  useEffect(() => {
    if (chemin === null) return
    const controleur = new AbortController()
    api.get(chemin, { signal: controleur.signal })
      .then((donnees) => setResultat({ cle, chemin, donnees, erreur: null }))
      .catch((erreur) => {
        if (erreur.name !== 'AbortError') setResultat({ cle, chemin, donnees: null, erreur })
      })
    return () => controleur.abort()
  }, [chemin, cle])

  const recharger = useCallback(() => setVersion((v) => v + 1), [])
  const aJour = resultat.cle === cle
  return {
    // Pendant un « recharger() », on garde les données précédentes : la page ne clignote pas
    donnees: resultat.chemin === chemin ? resultat.donnees : null,
    erreur: aJour ? resultat.erreur : null,
    chargement: cle !== null && !aJour,
    recharger,
  }
}
