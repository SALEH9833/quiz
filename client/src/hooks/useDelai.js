import { useEffect, useState } from 'react'

// Renvoie la valeur seulement quand elle n'a pas changé depuis « ms » millisecondes.
// Sert à la recherche : une seule requête quand on a fini de taper, pas une par lettre.
export function useDelai(valeur, ms = 300) {
  const [stable, setStable] = useState(valeur)
  useEffect(() => {
    const minuteur = setTimeout(() => setStable(valeur), ms)
    return () => clearTimeout(minuteur)
  }, [valeur, ms])
  return stable
}
