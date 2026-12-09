import { createContext } from 'react'

// { utilisateur, connecter, deconnecter }
// utilisateur : undefined = on vérifie encore, null = invité, objet = connecté
export const ContexteSession = createContext(null)
