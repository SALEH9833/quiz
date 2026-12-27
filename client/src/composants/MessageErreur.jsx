import { t } from '../outils/langue.js'
// Affiche une ErreurApi (ou n'importe quelle erreur) avec un bouton « Réessayer » si on en fournit un
export function MessageErreur({ erreur, reessayer }) {
  if (!erreur) return null
  return (
    <div className="alerte alerte-erreur" role="alert">
      <p>{erreur.message}</p>
      {reessayer && (
        <button type="button" className="bouton bouton-secondaire" onClick={reessayer}>
          {t('Réessayer')}
        </button>
      )}
    </div>
  )
}
