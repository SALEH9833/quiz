import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { PageAcces } from '../composants/PageAcces.jsx'
import { Champ } from '../composants/Champ.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { adresseDeRetour } from '../outils/retour.js'
import { destinationApresConnexion } from '../outils/espace.js'
import { t } from '../outils/langue.js'

export function Connexion() {
  const { utilisateur, connecter } = useSession()
  const { search, state } = useLocation()
  const naviguer = useNavigate()
  const retour = adresseDeRetour(search)
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [jeton, setJeton] = useState(null)              // double authentification : 2e étape (le code)
  const [code, setCode] = useState('')
  const [secours, setSecours] = useState(false)
  const { envoyer, envoi, erreur, effacer } = useEnvoi()

  if (utilisateur) return <Navigate to={destinationApresConnexion(utilisateur, retour)} replace />    // déjà connecté

  async function soumettre(e) {
    e.preventDefault()
    try {
      const u = await envoyer(() => api.post('/comptes/connexion', { email, motDePasse }))
      if (u.deuxFacteurs) { setJeton(u.jeton); setMotDePasse(''); return }
      connecter(u)
      naviguer(destinationApresConnexion(u, retour), { replace: true })
    } catch {
      setMotDePasse('')            // l'erreur s'affiche ; on vide seulement le mot de passe
    }
  }

  async function soumettreCode(e) {
    e.preventDefault()
    try {
      const u = await envoyer(() => api.post('/comptes/connexion/code', { jeton, code }))
      connecter(u)
      naviguer(destinationApresConnexion(u, retour), { replace: true })
    } catch (err) {
      setCode('')
      if (err?.code === 'JETON_EXPIRE') { setJeton(null); setSecours(false) }      // plus de 5 minutes : on recommence
    }
  }

  if (jeton) {
    return (
      <PageAcces titre={t('Double authentification')}>
        <form className="carte formulaire" onSubmit={soumettreCode}>
          <p className="aide">{secours
            ? t('Tapez l’un de vos codes de secours (chacun ne sert qu’une fois).')
            : t('Ouvrez votre application d’authentification et tapez le code à 6 chiffres affiché pour Quiz.')}</p>
          <MessageErreur erreur={erreur} />
          {secours
            ? <Champ label={t('Code de secours')} autoComplete="one-time-code" required autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
            : <Champ label={t('Code à 6 chiffres')} inputMode="numeric" autoComplete="one-time-code" required autoFocus pattern="\d{3} ?\d{3}" maxLength={7}
                value={code} onChange={(e) => setCode(e.target.value)} />}
          <button type="submit" className="bouton bouton-pilule bouton-citron bouton-plein" disabled={envoi}>{envoi ? t('Vérification…') : t('Valider')}</button>
          <button type="button" className="bouton-lien lien-oubli" onClick={() => { setSecours(!secours); setCode(''); effacer() }}>
            {secours ? t('Utiliser le code de l’application') : t('Téléphone perdu ? Utiliser un code de secours')}
          </button>
        </form>
        <p className="acces-bas"><button type="button" className="bouton-lien" onClick={() => { setJeton(null); setCode(''); effacer() }}>{t('Revenir à la connexion')}</button></p>
      </PageAcces>
    )
  }

  return (
    <PageAcces titre={t('Connexion')}>
      <form className="carte formulaire" onSubmit={soumettre}>
        {state?.message && !erreur && <p className="alerte alerte-succes">{state.message}</p>}
        <MessageErreur erreur={erreur} />
        <Champ label={t('E-mail')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Champ label={t('Mot de passe')} type="password" autoComplete="current-password" required value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
        <button type="submit" className="bouton bouton-pilule bouton-citron bouton-plein" disabled={envoi}>{envoi ? t('Connexion…') : t('Se connecter')}</button>
        <Link to="/mot-de-passe-oublie" className="lien-oubli">{t('Mot de passe oublié ?')}</Link>
      </form>
      <p className="acces-bas">{t('Pas encore de compte ?')}{' '}<Link to={`/inscription${search}`}>{t('Créer un compte')}</Link></p>
    </PageAcces>
  )
}
