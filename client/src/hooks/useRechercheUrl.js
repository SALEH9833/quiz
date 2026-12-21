import { useEffect, useState } from 'react'

// Un champ de recherche relié à l'URL : il suit l'URL (bouton Retour) et la change 350 ms après la dernière touche
export function useRechercheUrl(valeurUrl, changer) {
  const [saisie, setSaisie] = useState(valeurUrl)
  const [vue, setVue] = useState(valeurUrl)
  if (vue !== valeurUrl) { setVue(valeurUrl); setSaisie(valeurUrl) }
  useEffect(() => {
    if (saisie.trim() === valeurUrl) return undefined
    const t = setTimeout(() => changer(saisie.trim()), 350)
    return () => clearTimeout(t)
  })
  return [saisie, setSaisie]
}
