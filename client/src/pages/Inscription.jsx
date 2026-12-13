import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { PageAcces } from '../composants/PageAcces.jsx'
import { Champ } from '../composants/Champ.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { adresseDeRetour } from '../outils/retour.js'

// BF-P09. Les règles affichées sont les mêmes que celles du serveur, qui reste seul juge.
export function Inscription() {
  const { utilisateur, connecter } = useSession()
  const { search } = useLocation()
  const naviguer = useNavigate()
  const retour = adresseDeRetour(search)
  const [form, setForm] = useState({ pseudo: '', email: '', motDePasse: '', confirmation: '' })
  const [erreurLocale, setErreurLocale] = useState(null)
  const { envoyer, envoi, erreur } = useEnvoi()

  if (utilisateur) return <Navigate to={retour} replace />

  const modifier = (cle) => (e) => setForm({ ...form, [cle]: e.target.value })

  async function soumettre(e) {
    e.preventDefault()
    if (form.motDePasse !== form.confirmation) {
      setErreurLocale(new Error('Les deux mots de passe ne sont pas identiques'))
      return
    }
    setErreurLocale(null)
    try {
      const { pseudo, email, motDePasse } = form
      const u = await envoyer(() => api.post('/comptes/inscription', { pseudo, email, motDePasse }))
      connecter(u)                        // le serveur a déjà posé le cookie de session
      naviguer(retour, { replace: true })
    } catch {
      // affichée par <MessageErreur>
    }
  }

  return (
    <PageAcces titre="Créer un compte">
      <form className="carte formulaire" onSubmit={soumettre}>
        <MessageErreur erreur={erreurLocale ?? erreur} />
        <Champ label="Pseudo" autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]{3,30}"
          aide="3 à 30 caractères : lettres, chiffres ou _ (sans espace ni tiret). Visible au classement."
          value={form.pseudo} onChange={modifier('pseudo')} />
        <Champ label="E-mail" type="email" autoComplete="email" required maxLength={255}
          aide="Jamais affiché publiquement." value={form.email} onChange={modifier('email')} />
        <Champ label="Mot de passe" type="password" autoComplete="new-password" required minLength={10}
          aide="Au moins 10 caractères." value={form.motDePasse} onChange={modifier('motDePasse')} />
        <Champ label="Confirmer le mot de passe" type="password" autoComplete="new-password" required minLength={10}
          value={form.confirmation} onChange={modifier('confirmation')} />
        <button type="submit" className="bouton bouton-pilule bouton-citron bouton-plein" disabled={envoi}>{envoi ? 'Création…' : 'Créer mon compte'}</button>
      </form>
      <p className="acces-bas">Déjà inscrit ? <Link to={`/connexion${search}`}>Se connecter</Link></p>
      <p className="acces-bas">Vous êtes professeur ? <Link to="/devenir-professeur">Demander un compte professeur</Link></p>
    </PageAcces>
  )
}
