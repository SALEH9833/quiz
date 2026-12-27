import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { t } from '../../outils/langue.js'

// Mes classes : je regroupe mes élèves (avec leur compte) pour leur donner des devoirs et suivre leurs notes
export function Classes() {
  const classes = useApi('/createur/classes')
  const action = useEnvoi()
  const [nom, setNom] = useState('')

  function creer(e) {
    e.preventDefault()
    action.envoyer(() => api.post('/createur/classes', { nom })).then(() => { setNom(''); classes.recharger() }).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre={t('Mes classes')}
        resume={t('Regroupez vos élèves : ils rejoignent la classe avec un code, ou vous importez leur liste (prénom, nom, e-mail) et ils reçoivent un e-mail pour activer leur compte.')} />
      <form className="carte carte-ajout-ligne" onSubmit={creer}>
        <span className="icone-tuile"><Icone nom="plus" /></span>
        <input className="champ-nu" placeholder={t('Nom de la nouvelle classe (ex. ISIR 2026, groupe A)')} aria-label={t('Nom de la nouvelle classe')}
          value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} />
        <button type="submit" className="bouton bouton-pilule" disabled={nom.trim().length < 2 || action.envoi}>{t('Créer la classe')}</button>
      </form>
      <MessageErreur erreur={action.erreur ?? classes.erreur} reessayer={classes.erreur ? classes.recharger : undefined} />
      {classes.chargement && !classes.donnees && <Chargement />}
      {classes.donnees?.length === 0 && <EtatVide icone="utilisateurs" titre={t('Aucune classe pour l’instant')} texte={t('Créez votre première classe ci-dessus.')} />}
      {classes.donnees?.length > 0 && (
        <ul className="grille-cartes grille-cartes-larges">
          {classes.donnees.map((c) => (
            <li key={c.id} className="carte-element">
              <div className="carte-element-haut">
                <span className="icone-tuile"><Icone nom="utilisateurs" /></span>
                <div className="carte-element-titre">
                  <strong>{c.nom}</strong>
                  <small>{t('créée le')}{' '}{formaterDateCourte(c.creeLe)}{c.codeInvitation ? ` · code ${c.codeInvitation}` : t(' · invitations fermées')}</small>
                </div>
              </div>
              <div className="carte-element-meta"><span>{pluriel(c.nombreEleves, 'élève')}</span></div>
              <div className="carte-actions">
                <Link to={`/createur/classes/${c.id}`} className="bouton bouton-petit">{t('Ouvrir la classe')}{' '}<Icone nom="fleche" taille={16} /></Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
