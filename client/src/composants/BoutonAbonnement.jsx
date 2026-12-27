import { Link, useLocation } from 'react-router'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { t } from '../outils/langue.js'

// S'abonner à un professeur (ou se désabonner). Sans compte : le bouton mène à la connexion.
// etat : { abonne, courriels, abonnes } ; changer(nouvelEtat) après chaque action
export function BoutonAbonnement({ pseudo, etat, changer }) {
  const { utilisateur } = useSession()
  const { pathname } = useLocation()
  const action = useEnvoi()
  if (!utilisateur) {
    return (
      <Link to={`/connexion?retour=${encodeURIComponent(pathname)}`} className="bouton bouton-pilule bouton-citron">
        <Icone nom="plus" taille={16} />{' '}{t('S’abonner')}
      </Link>
    )
  }
  const basculer = () => action.envoyer(() => (etat.abonne
    ? api.supprimer(`/profs/${pseudo}/abonnement`)
    : api.post(`/profs/${pseudo}/abonnement`, { courriels: true }))).then(changer).catch(() => {})
  const courriels = () => action.envoyer(() => api.post(`/profs/${pseudo}/abonnement`, { courriels: !etat.courriels }))
    .then(changer).catch(() => {})
  return (
    <div className="abonnement">
      <button type="button" className={`bouton bouton-pilule ${etat.abonne ? 'bouton-secondaire' : 'bouton-citron'}`}
        aria-pressed={etat.abonne} disabled={action.envoi} onClick={basculer}>
        <Icone nom={etat.abonne ? 'juste' : 'plus'} taille={16} /> {etat.abonne ? t('Abonné') : t('S’abonner')}
      </button>
      {etat.abonne && (
        <label className="interrupteur interrupteur-petit">
          <input type="checkbox" role="switch" checked={etat.courriels} disabled={action.envoi} onChange={courriels} />
          <span className="interrupteur-piste" aria-hidden="true" />
          {t('Un e-mail à chaque nouveau quiz')}
        </label>
      )}
      <MessageErreur erreur={action.erreur} />
    </div>
  )
}
