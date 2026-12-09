import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { ContexteSession } from './contexte.js'

// Au démarrage, on demande au serveur qui est connecté (le cookie est httpOnly : JavaScript ne le lit pas)
export function SessionProvider({ children }) {
  const [utilisateur, setUtilisateur] = useState(undefined)

  useEffect(() => {
    const controleur = new AbortController()
    api.get('/comptes/moi', { signal: controleur.signal })
      .then(setUtilisateur)
      .catch((err) => {
        if (err.name !== 'AbortError') setUtilisateur(null)
      })
    return () => controleur.abort()
  }, [])

  // Après inscription, connexion ou modification du profil : le serveur renvoie l'utilisateur
  const connecter = useCallback((u) => setUtilisateur(u), [])

  const deconnecter = useCallback(async () => {
    try {
      await api.post('/comptes/deconnexion')
    } finally {
      setUtilisateur(null) // même si la session avait déjà expiré côté serveur
    }
  }, [])

  const valeur = useMemo(() => ({ utilisateur, connecter, deconnecter }), [utilisateur, connecter, deconnecter])
  return <ContexteSession.Provider value={valeur}>{children}</ContexteSession.Provider>
}
