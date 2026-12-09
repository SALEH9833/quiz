import { useEffect, useState } from 'react'

// Secondes restantes avant « fin » (un horodatage en ms), rafraîchies 4 fois par seconde.
// Le chrono affiché n'est qu'indicatif : c'est le SERVEUR qui mesure le temps (RG-12, RG-13).
export function useSecondesRestantes(fin) {
  const [maintenant, setMaintenant] = useState(() => Date.now())
  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(Date.now()), 250)
    return () => clearInterval(minuteur)
  }, [fin])
  return Math.max(0, Math.ceil((fin - maintenant) / 1000))
}
