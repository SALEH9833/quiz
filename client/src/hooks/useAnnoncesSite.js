import { useEffect, useState } from 'react'
import { lireAnnoncesSite } from '../outils/annonces.js'

// Les annonces actives (écrites dans l'administration) ; [] tant qu'elles arrivent
export function useAnnoncesSite() {
  const [annonces, setAnnonces] = useState([])
  useEffect(() => {
    let actif = true
    lireAnnoncesSite().then((a) => { if (actif) setAnnonces(Array.isArray(a) ? a : []) })
    return () => { actif = false }
  }, [])
  return annonces
}

