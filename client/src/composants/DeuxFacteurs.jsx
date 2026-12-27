import { useMemo, useState } from 'react'
import qrcode from 'qrcode-generator'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Champ } from './Champ.jsx'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { copierTexte } from '../outils/pressePapiers.js'
import { t } from '../outils/langue.js'

// La double authentification dans « Mon compte » (BF-C34) : l'activer (QR code + premier code), voir ses codes
// de secours une seule fois, en refaire, ou la désactiver (mot de passe + code).
export function DeuxFacteurs() {
  const { utilisateur, actualiser } = useSession()
  const [etape, setEtape] = useState(null)       // null, { secret, adresse }, { codesSecours }, 'desactiver', 'secours'
  const action = useEnvoi()
  const actif = utilisateur.deuxFacteursActif
  const exige = utilisateur.role === 'ADMIN'

  async function preparer() {
    const p = await action.envoyer(() => api.post('/comptes/moi/deux-facteurs/preparer')).catch(() => null)
    if (p) setEtape(p)
  }

  return (
    <section className="carte deux-facteurs" aria-labelledby="titre-2fa">
      <h2 id="titre-2fa" className="titre-carte"><Icone nom="cle" taille={18} />{' '}{t('Double authentification')}</h2>
      <p className={`etat-2fa${actif ? ' actif' : ''}`}>
        <Icone nom={actif ? 'verifie' : 'alerte'} taille={16} />
        {actif ? t('Activée : un code de votre téléphone est demandé à chaque connexion.') : t('Désactivée : votre mot de passe suffit pour vous connecter.')}
      </p>
      {!actif && exige && <p className="alerte alerte-erreur">{t('Compte administrateur : la double authentification est exigée pour utiliser l’administration.')}</p>}

      {etape?.codesSecours ? (
        <CodesSecours codes={etape.codesSecours} fermer={() => { setEtape(null); actualiser() }} />
      ) : etape?.adresse ? (
        <Activation preparation={etape} annuler={() => setEtape(null)} activee={(codes) => setEtape({ codesSecours: codes })} />
      ) : etape === 'desactiver' || etape === 'secours' ? (
        <Confirmation mode={etape} annuler={() => setEtape(null)}
          fini={(r) => { if (r?.codesSecours) setEtape({ codesSecours: r.codesSecours }); else { setEtape(null); actualiser() } }} />
      ) : !actif ? (
        <>
          <p className="aide">
            {t('Même si quelqu’un découvre votre mot de passe, il ne pourra pas se connecter sans votre téléphone. Il vous faut une application d’authentification gratuite : Google Authenticator, Microsoft Authenticator, 2FAS ou Aegis.')}
          </p>
          <MessageErreur erreur={action.erreur} />
          <button type="button" className="bouton bouton-pilule bouton-citron" onClick={preparer} disabled={action.envoi}>
            <Icone nom="cle" taille={16} />{' '}{t('Activer la double authentification')}
          </button>
        </>
      ) : (
        <div className="actions-2fa">
          <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={() => setEtape('secours')}>{t('Nouveaux codes de secours')}</button>
          <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={() => setEtape('desactiver')}>{t('Désactiver')}</button>
        </div>
      )}
    </section>
  )
}

// 1. Scanner le QR code (ou taper la clé), 2. donner le premier code : c'est activé
function Activation({ preparation, annuler, activee }) {
  const [code, setCode] = useState('')
  const action = useEnvoi()
  const image = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(preparation.adresse)
    q.make()
    return q.createDataURL(5, 2)
  }, [preparation.adresse])

  async function soumettre(e) {
    e.preventDefault()
    const r = await action.envoyer(() => api.post('/comptes/moi/deux-facteurs/activer', { code })).catch(() => null)
    if (r) activee(r.codesSecours)
    else setCode('')
  }

  return (
    <form className="activation-2fa" onSubmit={soumettre}>
      <ol className="etapes-2fa">
        <li>
          {t('Dans votre application, ajoutez un compte et')}{' '}<strong>{t('scannez ce QR code')}</strong>.
          <img className="qr-2fa" src={image} alt={t('QR code à scanner avec l’application d’authentification')} width={210} height={210} />
          <details>
            <summary>{t('Je ne peux pas scanner')}</summary>
            <p className="aide">{t('Choisissez « Saisir une clé » et tapez :')}</p>
            <code className="cle-2fa">{preparation.secret.match(/.{1,4}/g).join(' ')}</code>
          </details>
        </li>
        <li>
          {t('Tapez le')}{' '}<strong>{t('code à 6 chiffres')}</strong>{' '}{t('que l’application affiche.')}
          <MessageErreur erreur={action.erreur} />
          <Champ label={t('Code')} inputMode="numeric" autoComplete="one-time-code" required pattern="\d{3} ?\d{3}" maxLength={7}
            value={code} onChange={(e) => setCode(e.target.value)} />
        </li>
      </ol>
      <div className="actions-2fa">
        <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={action.envoi}>{t('Activer')}</button>
        <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={annuler}>{t('Annuler')}</button>
      </div>
    </form>
  )
}

// Les codes de secours : montrés une seule fois, à garder en lieu sûr (téléphone perdu)
function CodesSecours({ codes, fermer }) {
  const [copie, setCopie] = useState(false)
  const texte = t('Codes de secours Quiz (chacun sert une seule fois)\n\n{v1}\n', { v1: codes.join('\n') })
  function telecharger() {
    const lien = document.createElement('a')
    lien.href = URL.createObjectURL(new Blob([texte], { type: 'text/plain;charset=utf-8' }))
    lien.download = 'codes-de-secours-quiz.txt'
    lien.click()
    setTimeout(() => URL.revokeObjectURL(lien.href), 1000)
  }
  return (
    <div className="codes-secours">
      <p className="alerte alerte-succes"><Icone nom="verifie" taille={16} />{' '}{t('C’est fait. Gardez ces codes de secours en lieu sûr : ils sont montrés une seule fois.')}</p>
      <p className="aide">{t('Si vous perdez votre téléphone, chaque code remplace une fois le code de l’application.')}</p>
      <ul className="liste-codes">{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
      <div className="actions-2fa">
        <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={telecharger}><Icone nom="telecharger" taille={16} />{' '}{t('Télécharger')}</button>
        <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={() => copierTexte(texte).then(() => setCopie(true))}>
          <Icone nom="copier" taille={16} /> {copie ? t('Copiés') : t('Copier')}
        </button>
        <button type="button" className="bouton bouton-pilule bouton-citron" onClick={fermer}>{t('Je les ai gardés')}</button>
      </div>
    </div>
  )
}

// Désactiver ou refaire les codes de secours : le mot de passe et un code
function Confirmation({ mode, annuler, fini }) {
  const [motDePasse, setMotDePasse] = useState('')
  const [code, setCode] = useState('')
  const action = useEnvoi()
  const adresse = mode === 'desactiver' ? '/comptes/moi/deux-facteurs/desactiver' : '/comptes/moi/deux-facteurs/codes-secours'

  async function soumettre(e) {
    e.preventDefault()
    const r = await action.envoyer(() => api.post(adresse, { motDePasse, code })).then((x) => x ?? {}).catch(() => null)
    if (r) fini(r)
    else setCode('')
  }

  return (
    <form className="formulaire" onSubmit={soumettre}>
      <p className="aide">{mode === 'desactiver'
        ? t('Pour désactiver, confirmez avec votre mot de passe et un code de l’application (ou un code de secours).')
        : t('Les anciens codes de secours ne marcheront plus. Confirmez avec votre mot de passe et un code de l’application.')}</p>
      <MessageErreur erreur={action.erreur} />
      <Champ label={t('Mot de passe')} type="password" autoComplete="current-password" required value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
      <Champ label={t('Code à 6 chiffres ou code de secours')} autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} />
      <div className="actions-2fa">
        <button type="submit" className={`bouton bouton-pilule ${mode === 'desactiver' ? 'bouton-danger' : 'bouton-citron'}`} disabled={action.envoi}>
          {mode === 'desactiver' ? t('Désactiver') : t('Créer de nouveaux codes')}
        </button>
        <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={annuler}>{t('Annuler')}</button>
      </div>
    </form>
  )
}
