import { useState } from 'react'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Champ } from './Champ.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { Avatar } from './Avatar.jsx'
import { Icone } from './Icone.jsx'
import { preparerPhoto } from '../outils/images.js'
import { t } from '../outils/langue.js'

// Les trois formulaires du compte, partagés par le profil joueur et la page « Mon compte » de l'équipe
export function FormulairesCompte() {
  return (
    <div className="grille-formulaires">
      <FormulairePhoto />
      <FormulaireInfos />
      <FormulaireMessages />
      <FormulaireEmail />
      <FormulaireMotDePasse />
    </div>
  )
}

// Un petit formulaire de profil : envoie, met à jour la session, affiche « Enregistré »
function useModifierProfil() {
  const { actualiser } = useSession()
  const envoi = useEnvoi()
  const [succes, setSucces] = useState('')
  async function modifier(corps, message) {
    setSucces('')
    await envoi.envoyer(() => api.patch('/comptes/moi', corps))
    await actualiser()             // relit tout le compte (sa classe comprise)
    setSucces(message)
  }
  return { ...envoi, modifier, succes }
}

function Succes({ texte }) {
  return texte ? <p className="alerte alerte-succes" role="status">{texte}</p> : null
}

// La photo de profil : choisie sur l'appareil, recadrée en carré, visible partout à côté du pseudo
function FormulairePhoto() {
  const { utilisateur, actualiser } = useSession()
  const action = useEnvoi()
  const [succes, setSucces] = useState('')
  async function choisir(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setSucces('')
    try {
      await action.envoyer(async () => api.post('/comptes/moi/photo', await preparerPhoto(fichier)))
      await actualiser()
      setSucces(t('Photo enregistrée'))
    } catch { /* l'erreur s'affiche */ }
  }
  function retirer() {
    setSucces('')
    action.envoyer(() => api.supprimer('/comptes/moi/photo')).then(actualiser).then(() => setSucces(t('Photo retirée'))).catch(() => {})
  }
  return (
    <div className="carte formulaire formulaire-photo">
      <h3>{t('Photo de profil')}</h3>
      <MessageErreur erreur={action.erreur} />
      <Succes texte={succes} />
      <div className="photo-profil">
        <Avatar utilisateur={utilisateur} grand />
        <div className="photo-profil-actions">
          <label className="bouton bouton-pilule bouton-citron">
            <Icone nom="image" taille={16} /> {action.envoi ? t('Envoi…') : utilisateur.avatar ? t('Changer la photo') : t('Choisir une photo')}
            <input type="file" accept="image/*" hidden disabled={action.envoi} onChange={choisir} />
          </label>
          {utilisateur.avatar && <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={action.envoi} onClick={retirer}>{t('Retirer')}</button>}
          <small className="aide">{t('Depuis votre téléphone ou votre ordinateur. Elle s’affiche à côté de votre pseudo : classements, messages, commentaires, classe.')}</small>
        </div>
      </div>
    </div>
  )
}

function FormulaireInfos() {
  const { utilisateur } = useSession()
  const [pseudo, setPseudo] = useState(utilisateur.pseudo)
  const { modifier, envoi, erreur, succes } = useModifierProfil()

  function soumettre(e) {
    e.preventDefault()
    if (pseudo === utilisateur.pseudo) return
    modifier({ pseudo }, t('Pseudo enregistré')).catch(() => {})
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>{t('Pseudo')}</h3>
      <MessageErreur erreur={erreur} />
      <Succes texte={succes} />
      <Champ label={t('Pseudo')} required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]{3,30}" aide={t('Lettres, chiffres ou _.')} value={pseudo} onChange={(e) => setPseudo(e.target.value)} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>{t('Enregistrer')}</button>
    </form>
  )
}

// Qui peut m'écrire en message privé
function FormulaireMessages() {
  const { utilisateur } = useSession()
  const { modifier, envoi, erreur, succes } = useModifierProfil()
  const choisir = (e) => modifier({ messagesDe: e.target.value }, t('Réglage enregistré')).catch(() => {})
  return (
    <div className="carte formulaire">
      <h3>{t('Qui peut m’écrire ?')}</h3>
      <MessageErreur erreur={erreur} />
      <Succes texte={succes} />
      <label className="champ">
        <span>{t('Messages privés')}</span>
        <select value={utilisateur.messagesDe ?? 'TOUS'} disabled={envoi} onChange={choisir}>
          <option value="TOUS">{t('Tout le monde')}</option>
          <option value="CLASSE">{t('Seulement ma classe et mes professeurs')}</option>
        </select>
      </label>
      <small className="aide">{t('Vous pouvez aussi bloquer quelqu’un depuis la conversation. L’administration peut toujours vous écrire.')}</small>
    </div>
  )
}

function FormulaireEmail() {
  const [email, setEmail] = useState('')
  const [motDePasseActuel, setMotDePasseActuel] = useState('')
  const { modifier, envoi, erreur, succes } = useModifierProfil()

  function soumettre(e) {
    e.preventDefault()
    modifier({ email, motDePasseActuel }, t('E-mail modifié'))
      .then(() => setEmail(''))
      .catch(() => {})
      .finally(() => setMotDePasseActuel(''))
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>{t('Changer d’e-mail')}</h3>
      <MessageErreur erreur={erreur} />
      <Succes texte={succes} />
      <Champ label={t('Nouvel e-mail')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Champ label={t('Mot de passe actuel')} type="password" autoComplete="current-password" required value={motDePasseActuel} onChange={(e) => setMotDePasseActuel(e.target.value)} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>{t('Changer l’e-mail')}</button>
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
      setErreurLocale(new Error(t('Les deux nouveaux mots de passe ne sont pas identiques')))
      return
    }
    setErreurLocale(null)
    modifier({ nouveauMotDePasse: form.nouveau, motDePasseActuel: form.actuel }, t('Mot de passe modifié'))
      .catch(() => {})
      .finally(() => setForm(vide))
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>{t('Changer de mot de passe')}</h3>
      <MessageErreur erreur={erreurLocale ?? erreur} />
      <Succes texte={succes} />
      <Champ label={t('Nouveau mot de passe')} type="password" autoComplete="new-password" required minLength={10} aide={t('Au moins 10 caractères.')} value={form.nouveau} onChange={changer('nouveau')} />
      <Champ label={t('Confirmer')} type="password" autoComplete="new-password" required minLength={10} value={form.confirmation} onChange={changer('confirmation')} />
      <Champ label={t('Mot de passe actuel')} type="password" autoComplete="current-password" required value={form.actuel} onChange={changer('actuel')} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>{t('Changer le mot de passe')}</button>
    </form>
  )
}
