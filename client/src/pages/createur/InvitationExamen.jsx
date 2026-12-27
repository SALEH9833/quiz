import { useMemo, useState } from 'react'
import qrcode from 'qrcode-generator'
import { api } from '../../api.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { copierTexte } from '../../outils/pressePapiers.js'
import { LOCALE, t } from '../../outils/langue.js'

// inviter des élèves avec un code (ou un lien, ou un QR code) au lieu de les ajouter un par un.
// L'élève ouvre le lien, se connecte (ou crée son compte), et il est inscrit à l'examen.
export function InvitationExamen({ examen, recharger }) {
  const action = useEnvoi()
  const [expireLe, setExpireLe] = useState('')
  const [copie, setCopie] = useState('')
  const [demain] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10))
  const code = examen.codeInvitation
  const lien = code ? `${window.location.origin}/invitation/${code}` : ''
  const qr = useMemo(() => {
    if (!lien) return null
    const q = qrcode(0, 'M')
    q.addData(lien)
    q.make()
    return q.createDataURL(6, 2)
  }, [lien])

  function creer(e) {
    e?.preventDefault()
    action.envoyer(() => api.post(`/createur/examens/${examen.id}/invitation`, { expireLe: expireLe || null })).then(recharger).catch(() => {})
  }
  function desactiver() {
    if (!window.confirm(t('Désactiver ce code ? Les élèves déjà inscrits le restent ; le lien ne fonctionnera plus.'))) return
    action.envoyer(() => api.supprimer(`/createur/examens/${examen.id}/invitation`)).then(recharger).catch(() => {})
  }
  function copier(texte, quoi) {
    copierTexte(texte).then(() => { setCopie(quoi); setTimeout(() => setCopie(''), 2000) }).catch(() => {})
  }

  return (
    <section className="carte invitation-examen">
      <h2 className="titre-carte"><Icone nom="cle" taille={18} />{' '}{t('Inviter avec un code')}</h2>
      <MessageErreur erreur={action.erreur} />
      {code ? (
        <div className="invitation-contenu">
          <div className="invitation-code">
            <span className="sur-titre">{t('Code de l’examen')}</span>
            <strong aria-label={`Code ${code}`}>{code.slice(0, 4)} {code.slice(4)}</strong>
            <span className="aide">
              {examen.codeExpireLe
                ? t('Valable jusqu’au {v1} inclus', { v1: new Date(examen.codeExpireLe).toLocaleDateString(LOCALE, { timeZone: 'UTC' }) })
                : t('Valable tant que vous ne le désactivez pas')}
            </span>
            <div className="carte-actions">
              <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => copier(lien, 'lien')}>
                <Icone nom="copier" taille={16} /> {copie === 'lien' ? t('Lien copié') : t('Copier le lien')}
              </button>
              <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => copier(code, 'code')}>
                {copie === 'code' ? t('Code copié') : t('Copier le code')}
              </button>
              <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={() => creer()}>{t('Nouveau code')}</button>
              <button type="button" className="bouton bouton-danger bouton-petit" disabled={action.envoi} onClick={desactiver}>{t('Désactiver')}</button>
            </div>
            <p className="aide">{t('Les élèves ouvrent')}{' '}<strong>{window.location.host}{'/invitation/'}{code}</strong>{' '}{t('(ou scannent le QR code), se connectent ou créent leur compte : ils sont inscrits automatiquement.')}</p>
          </div>
          {qr && <img className="invitation-qr" src={qr} alt={t('QR code de l’invitation : {lien}', { lien })} />}
        </div>
      ) : (
        <form className="invitation-creer" onSubmit={creer}>
          <p className="aide">{t('Partagez un code ou un lien : chaque élève qui l’ouvre avec son compte est inscrit tout seul. Pratique pour une classe entière.')}</p>
          <label className="champ-date">{t('Expire le (facultatif)')}
            <input type="date" min={demain} value={expireLe} onChange={(e) => setExpireLe(e.target.value)} />
          </label>
          <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={action.envoi}>
            <Icone nom="cle" taille={16} />{' '}{t('Créer un code d’invitation')}
          </button>
        </form>
      )}
    </section>
  )
}
