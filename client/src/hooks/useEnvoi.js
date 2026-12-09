import { useState } from 'react'

// Pour un formulaire : empêche le double envoi et garde l'erreur du serveur.
//   const { envoyer, envoi, erreur } = useEnvoi()
//   envoyer(() => api.post(...)).then(...)
export function useEnvoi() {
  const [etat, setEtat] = useState({ envoi: false, erreur: null })

  async function envoyer(action) {
    setEtat({ envoi: true, erreur: null })
    try {
      const resultat = await action()
      setEtat({ envoi: false, erreur: null })
      return resultat
    } catch (erreur) {
      setEtat({ envoi: false, erreur })
      throw erreur
    }
  }

  return { envoyer, ...etat, effacer: () => setEtat({ envoi: false, erreur: null }) }
}
