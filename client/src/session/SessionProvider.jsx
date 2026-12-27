import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, SESSION_EXPIREE } from '../api.js'
import { ContexteSession } from './contexte.js'
import { t } from '../outils/langue.js'

// Le navigateur se souvient qu'on était connecté (rien de secret : juste « oui ») pour expliquer
// une déconnexion automatique (30 minutes sans activité) au lieu de la laisser passer inaperçue.
const MEMO = 'quiz-connecte'
const lireMemo = () => { try { return localStorage.getItem(MEMO) === '1' } catch { return false } }
const ecrireMemo = (oui) => { try { if (oui) localStorage.setItem(MEMO, '1'); else localStorage.removeItem(MEMO) } catch { /* navigation privée */ } }

// Au démarrage, on demande au serveur qui est connecté (le cookie est httpOnly : JavaScript ne le lit pas)
export function SessionProvider({ children }) {
  const [utilisateur, setUtilisateurBrut] = useState(undefined)
  const [expiree, setExpiree] = useState(false)

  const setUtilisateur = useCallback((u) => {
    setUtilisateurBrut(u)
    if (u) { ecrireMemo(true); setExpiree(false) }
  }, [])

  // La session a expiré : on était connecté, le serveur ne nous reconnaît plus
  const expirer = useCallback(() => {
    if (lireMemo()) setExpiree(true)
    ecrireMemo(false)
    setUtilisateurBrut(null)
  }, [])

  useEffect(() => {
    const controleur = new AbortController()
    api.get('/comptes/moi', { signal: controleur.signal })
      .then((u) => (u ? setUtilisateur(u) : expirer()))
      .catch((err) => {
        if (err.name !== 'AbortError') setUtilisateurBrut(null)
      })
    return () => controleur.abort()
  }, [setUtilisateur, expirer])

  // Retour sur l'onglet : on revérifie qui est connecté (connexion ou déconnexion faite dans un autre onglet),
  // pour que l'en-tête et les pages ne montrent pas un état périmé
  useEffect(() => {
    function verifier() {
      if (document.visibilityState !== 'visible') return
      api.get('/comptes/moi')
        .then((u) => {
          ecrireMemo(Boolean(u))
          setUtilisateurBrut((avant) => {
            if (!u) return avant ? null : avant
            return avant && avant.id === u.id && avant.pseudo === u.pseudo && avant.avatar === u.avatar ? avant : u
          })
        })
        .catch(() => {})
    }
    document.addEventListener('visibilitychange', verifier)
    return () => document.removeEventListener('visibilitychange', verifier)
  }, [])

  // Pendant l'utilisation : une requête refusée (401) = session expirée
  useEffect(() => {
    window.addEventListener(SESSION_EXPIREE, expirer)
    return () => window.removeEventListener(SESSION_EXPIREE, expirer)
  }, [expirer])

  // Après inscription, connexion ou modification du profil : le serveur renvoie l'utilisateur
  // (puis on relit /comptes/moi : il donne aussi la classe de l'élève)
  const connecter = useCallback((u) => {
    setUtilisateur(u)
    api.get('/comptes/moi').then((complet) => { if (complet) setUtilisateur(complet) }).catch(() => {})
  }, [setUtilisateur])
  // Après avoir rejoint une classe (ou en avoir été retiré), le rôle affiché change
  const actualiser = useCallback(() => api.get('/comptes/moi').then((u) => { if (u) setUtilisateur(u) }).catch(() => {}), [setUtilisateur])

  const deconnecter = useCallback(async () => {
    try {
      await api.post('/comptes/deconnexion')
    } finally {
      ecrireMemo(false)
      setUtilisateurBrut(null) // même si la session avait déjà expiré côté serveur
    }
  }, [])

  const valeur = useMemo(() => ({ utilisateur, connecter, deconnecter, actualiser }), [utilisateur, connecter, deconnecter, actualiser])
  return (
    <ContexteSession.Provider value={valeur}>
      {expiree && (
        <div className="bandeau-expire" role="alert">
          <span>{t('Vous avez été déconnecté après 30 minutes sans activité. Reconnectez-vous pour continuer.')}</span>
          <a className="bouton bouton-petit bouton-citron" href="/connexion" onClick={() => setExpiree(false)}>{t('Se reconnecter')}</a>
          <button type="button" className="bandeau-fermer" aria-label={t('Fermer')} onClick={() => setExpiree(false)}>{t('×')}</button>
        </div>
      )}
      {children}
    </ContexteSession.Provider>
  )
}
