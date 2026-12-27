import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { PageAcces } from '../composants/PageAcces.jsx'
import { AVANTAGES_PROF } from '../outils/avantages.js'
import { Champ } from '../composants/Champ.jsx'
import { Icone } from '../composants/Icone.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { t } from '../outils/langue.js'

// 1. On donne son e-mail : un lien (valable 30 minutes, une seule fois) est envoyé.
// Le message est le même que le compte existe ou non : on ne révèle pas qui est inscrit.
export function MotDePasseOublie() {
  const [email, setEmail] = useState('')
  const [envoye, setEnvoye] = useState(false)
  const { envoyer, envoi, erreur } = useEnvoi()

  function soumettre(e) {
    e.preventDefault()
    envoyer(() => api.post('/comptes/mot-de-passe-oublie', { email })).then(() => setEnvoye(true)).catch(() => {})
  }

  return (
    <PageAcces titre={t('Mot de passe oublié')}>
      {envoye ? (
        <div className="carte formulaire acces-message">
          <span className="icone-tuile icone-tuile-grande"><Icone nom="juste" taille={26} /></span>
          <p>{t('Si un compte existe avec')}{' '}<strong>{email}</strong>{t(', un lien pour choisir un nouveau mot de passe vient d’y être envoyé. Il est valable 30 minutes.')}</p>
          <p className="aide">{t('Rien reçu ? Regardez dans les indésirables, ou demandez à l’administrateur un lien de réinitialisation.')}</p>
        </div>
      ) : (
        <form className="carte formulaire" onSubmit={soumettre}>
          <p className="aide">{t('Entrez l’adresse de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.')}</p>
          <MessageErreur erreur={erreur} />
          <Champ label={t('E-mail')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" className="bouton bouton-pilule bouton-citron bouton-plein" disabled={envoi}>{envoi ? t('Envoi…') : t('Recevoir le lien')}</button>
        </form>
      )}
      <p className="acces-bas"><Link to="/connexion">{t('Retour à la connexion')}</Link></p>
    </PageAcces>
  )
}

// 2. Le lien reçu ouvre cette page : on choisit le nouveau mot de passe
// Le lien d'activation d'un compte professeur : la même mécanique, d'autres mots
export function Activer() {
  return <Reinitialiser activation />
}

// Élève inscrit par son professeur : il choisit son mot de passe et son compte est prêt
export function Bienvenue() {
  return <Reinitialiser eleve />
}

export function Reinitialiser({ activation = false, eleve = false }) {
  const { jeton } = useParams()
  const naviguer = useNavigate()
  const [motDePasse, setMotDePasse] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [local, setLocal] = useState(null)
  const { envoyer, envoi, erreur } = useEnvoi()

  function soumettre(e) {
    e.preventDefault()
    setLocal(null)
    if (motDePasse !== confirmation) { setLocal(new Error(t('Les deux mots de passe ne sont pas identiques.'))); return }
    envoyer(() => api.post('/comptes/reinitialiser', { jeton, nouveauMotDePasse: motDePasse }))
      .then(() => naviguer('/connexion', { replace: true, state: { message: eleve
        ? t('Compte activé : connectez-vous avec votre e-mail et ce mot de passe. Votre classe vous attend dans « Mes classes ».')
        : activation
        ? t('Compte professeur activé : connectez-vous avec votre e-mail et ce mot de passe.')
        : t('Mot de passe changé : connectez-vous avec le nouveau.') } }))
      .catch(() => {})
  }

  return (
    <PageAcces titre={eleve ? t('Activer mon compte') : activation ? t('Activer mon compte professeur') : t('Nouveau mot de passe')}
      {...(activation ? { avantages: AVANTAGES_PROF, titreAvantages: t('Avec votre compte professeur') } : {})}>
      <form className="carte formulaire" onSubmit={soumettre}>
        {activation && <p>{t('Votre demande est acceptée. Confirmez que c’est bien vous en choisissant votre mot de passe.')}</p>}
        <MessageErreur erreur={local ?? erreur} />
        {erreur?.code === 'LIEN_INVALIDE' && <p className="aide"><Link to="/mot-de-passe-oublie">{t('Demander un nouveau lien')}</Link></p>}
        <Champ label={activation ? t('Mot de passe') : t('Nouveau mot de passe')} type="password" autoComplete="new-password" required minLength={10} aide={t('Au moins 10 caractères')}
          value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
        <Champ label={t('Confirmer le mot de passe')} type="password" autoComplete="new-password" required minLength={10}
          value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
        <button type="submit" className="bouton bouton-pilule bouton-citron bouton-plein" disabled={envoi}>{envoi ? t('Enregistrement…') : activation ? t('Activer mon compte') : t('Changer le mot de passe')}</button>
      </form>
      <p className="acces-bas"><Link to="/connexion">{t('Retour à la connexion')}</Link></p>
    </PageAcces>
  )
}
