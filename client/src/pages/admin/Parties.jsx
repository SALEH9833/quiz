import { useSearchParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ListeParties } from '../../composants/ListeParties.jsx'
import { Segments } from '../../composants/BarreOutils.jsx'
import { ExportGroupe } from '../../composants/ExportGroupe.jsx'
import { categoriesDe, idCategorie } from '../../outils/categories.js'
import { t } from '../../outils/langue.js'

// BF-A06 : toutes les parties d'un quiz, triables ; retirer (ou réintégrer) un score frauduleux
export function Parties() {
  const [url, setUrl] = useSearchParams()
  const publies = useApi('/admin/quiz?statut=PUBLIE')
  const categories = categoriesDe(publies.donnees ?? [])
  const categorieId = url.get('categorie') ?? ''
  const dansCategorie = (publies.donnees ?? []).filter((q) => !categorieId || idCategorie(q) === categorieId)
  const quizId = url.get('quiz') ?? dansCategorie[0]?.id ?? ''
  const liste = useApi(quizId ? `/admin/parties?quizId=${quizId}` : null)
  const envoi = useEnvoi()

  function basculer(p) {
    const retirer = !p.retireeDuClassement
    if (retirer && !window.confirm(t('Retirer le score de {joueur} ({score} points) du classement ?', { joueur: p.joueur, score: p.score }))) return
    envoi.envoyer(() => api.patch(`/admin/parties/${p.id}`, { retireeDuClassement: retirer })).then(liste.recharger).catch(() => {})
  }

  const titreQuiz = publies.donnees?.find((q) => q.id === quizId)?.titre ?? 'quiz'
  const action = (p) => (p.invite ? null : (
    <button type="button" className={`bouton bouton-lien${p.retireeDuClassement ? '' : ' danger'}`} disabled={envoi.envoi} onClick={() => basculer(p)}>
      {p.retireeDuClassement ? t('Réintégrer') : t('Retirer du classement')}
    </button>
  ))

  return (
    <>
      <EnTetePage titre={t('Scores')}
        resume={t('Un score impossible (trop rapide, trop parfait) ? Retirez-le du classement : la partie reste dans l’historique du joueur.')} />
      <MessageErreur erreur={envoi.erreur ?? liste.erreur ?? publies.erreur} />
      {publies.donnees?.length > 0 && (
        <>
          <div className="barre-outils">
            <Segments libelle={t('Catégorie')} valeur={categorieId} changer={(c) => setUrl(c ? { categorie: c } : {})}
              options={[{ valeur: '', libelle: t('Toutes'), nombre: publies.donnees.length },
                ...categories.map((c) => ({ valeur: c.id, libelle: c.nom, nombre: c.nombre }))]} />
          </div>
          {categorieId && (
            <ExportGroupe key={categorieId} chemin={`/admin/parties?categorieId=${categorieId}`}
              nom={categories.find((c) => c.id === categorieId)?.nom ?? t('catégorie|filtre')}
              description={t('tous les créateurs, triés par quiz puis score')} />
          )}
          <div className="filtres-boutons" role="tablist" aria-label={t('Choisir un quiz')}>
            {dansCategorie.map((q) => (
              <button key={q.id} type="button" role="tab" aria-selected={q.id === quizId}
                className={`pastille-bouton${q.id === quizId ? ' actif' : ''}`}
                onClick={() => setUrl({ ...(categorieId && { categorie: categorieId }), quiz: q.id })}>
                {q.titre}
              </button>
            ))}
          </div>
        </>
      )}
      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees && (
        <ListeParties key={quizId} parties={liste.donnees.parties} titreQuiz={titreQuiz} action={action}
          vide={t('Aucune partie terminée pour ce quiz.')} />
      )}
    </>
  )
}
