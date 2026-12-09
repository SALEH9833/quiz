import { useState } from 'react'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Champ } from './Champ.jsx'
import { MessageErreur } from './MessageErreur.jsx'

// Les trois formulaires du compte, partagés par le profil joueur et la page « Mon compte » de l'équipe
export function FormulairesCompte() {
  return (
    <div className="grille-formulaires">
      <FormulaireInfos />
      <FormulaireEmail />
      <FormulaireMotDePasse />
    </div>
  )
}

// Un petit formulaire de profil : envoie, met à jour la session, affiche « Enregistré »
function useModifierProfil() {
  const { connecter } = useSession()
  const envoi = useEnvoi()
  const [succes, setSucces] = useState('')
  async function modifier(corps, message) {
    setSucces('')
    const u = await envoi.envoyer(() => api.patch('/comptes/moi', corps))
    connecter(u)
    setSucces(message)
  }
  return { ...envoi, modifier, succes }
}

function Succes({ texte }) {
  return texte ? <p className="alerte alerte-succes" role="status">{texte}</p> : null
}

function FormulaireInfos() {
  const { utilisateur } = useSession()
  const [pseudo, setPseudo] = useState(utilisateur.pseudo)
  const [avatar, setAvatar] = useState(utilisateur.avatar ?? '')
  const { modifier, envoi, erreur, succes } = useModifierProfil()

  function soumettre(e) {
    e.preventDefault()
    const corps = {}
    if (pseudo !== utilisateur.pseudo) corps.pseudo = pseudo
    if (avatar.trim() !== (utilisateur.avatar ?? '')) corps.avatar = avatar.trim() || null
    if (Object.keys(corps).length === 0) return
    modifier(corps, 'Profil enregistré').catch(() => {})
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>Pseudo et avatar</h3>
      <MessageErreur erreur={erreur} />
      <Succes texte={succes} />
      <Champ label="Pseudo" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]{3,30}" aide="Lettres, chiffres ou _." value={pseudo} onChange={(e) => setPseudo(e.target.value)} />
      <Champ label="Avatar (adresse d’une image)" type="url" placeholder="https://…" maxLength={500}
        aide="Une adresse https://. Laissez vide pour retirer l’avatar." value={avatar} onChange={(e) => setAvatar(e.target.value)} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>Enregistrer</button>
    </form>
  )
}

function FormulaireEmail() {
  const [email, setEmail] = useState('')
  const [motDePasseActuel, setMotDePasseActuel] = useState('')
  const { modifier, envoi, erreur, succes } = useModifierProfil()

  function soumettre(e) {
    e.preventDefault()
    modifier({ email, motDePasseActuel }, 'E-mail modifié')
      .then(() => setEmail(''))
      .catch(() => {})
      .finally(() => setMotDePasseActuel(''))
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>Changer d’e-mail</h3>
      <MessageErreur erreur={erreur} />
      <Succes texte={succes} />
      <Champ label="Nouvel e-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Champ label="Mot de passe actuel" type="password" autoComplete="current-password" required value={motDePasseActuel} onChange={(e) => setMotDePasseActuel(e.target.value)} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>Changer l’e-mail</button>
    </form>
  )
}

function FormulaireMotDePasse() {
  const vide = { nouveau: '', confirmation: '', actuel: '' }
  const [form, setForm] = useState(vide)
  const [erreurLocale, setErreurLocale] = useState(null)
  const { modifier, envoi, erreur, succes } = useModifierProfil()
  const changer = (cle) => (e) => setForm({ ...form, [cle]: e.target.value })

  function soumettre(e) {
    e.preventDefault()
    if (form.nouveau !== form.confirmation) {
      setErreurLocale(new Error('Les deux nouveaux mots de passe ne sont pas identiques'))
      return
    }
    setErreurLocale(null)
    modifier({ nouveauMotDePasse: form.nouveau, motDePasseActuel: form.actuel }, 'Mot de passe modifié')
      .catch(() => {})
      .finally(() => setForm(vide))
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>Changer de mot de passe</h3>
      <MessageErreur erreur={erreurLocale ?? erreur} />
      <Succes texte={succes} />
      <Champ label="Nouveau mot de passe" type="password" autoComplete="new-password" required minLength={10} aide="Au moins 10 caractères." value={form.nouveau} onChange={changer('nouveau')} />
      <Champ label="Confirmer" type="password" autoComplete="new-password" required minLength={10} value={form.confirmation} onChange={changer('confirmation')} />
      <Champ label="Mot de passe actuel" type="password" autoComplete="current-password" required value={form.actuel} onChange={changer('actuel')} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>Changer le mot de passe</button>
    </form>
  )
}
