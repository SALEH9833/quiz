import { useSearchParams } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { ExportGroupe } from '../../composants/ExportGroupe.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { categoriesDe } from '../../outils/categories.js'
import { RapportQuiz } from './RapportQuiz.jsx'

// Mes rapports : je choisis une catégorie (parmi celles de MES quiz), j'exporte toute la catégorie,
// ou j'ouvre le rapport détaillé d'un quiz. Le serveur ne renvoie jamais les parties des quiz d'un autre.
export function Rapports() {
  const [url, setUrl] = useSearchParams()
  const { donnees, erreur, chargement, recharger } = useApi('/createur/quiz')
  // Les quiz publiés d'abord, les archivés ensuite
  const jouables = [...(donnees?.filter((q) => q.statut === 'PUBLIE') ?? []), ...(donnees?.filter((q) => q.statut === 'ARCHIVE') ?? [])]
  const categories = categoriesDe(jouables)
  const categorieId = url.get('categorie') ?? ''
  const dansCategorie = jouables.filter((q) => !categorieId || q.categorieId === categorieId)
  const quizId = url.get('quiz') ?? dansCategorie[0]?.id ?? ''
  const categorie = categories.find((c) => c.id === categorieId)

  return (
    <>
      <EnTetePage titre="Rapports" resume="Choisissez une catégorie pour exporter toutes ses parties, ou un quiz pour son rapport détaillé." />
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees && jouables.length === 0 && (
        <EtatVide icone="rapport" titre="Pas encore de rapport" texte="Un rapport apparaît dès qu’un de vos quiz est publié." />
      )}
      {jouables.length > 0 && (
        <>
          <div className="barre-outils">
            <Segments libelle="Catégorie" valeur={categorieId} changer={(c) => setUrl(c ? { categorie: c } : {})}
              options={[{ valeur: '', libelle: 'Toutes', nombre: jouables.length },
                ...categories.map((c) => ({ valeur: c.id, libelle: c.nom, nombre: c.nombre }))]} />
          </div>

          <ExportGroupe key={categorieId || 'toutes'}
            chemin={`/createur/parties${categorieId ? `?categorieId=${categorieId}` : ''}`}
            nom={categorie ? categorie.nom : 'toutes mes catégories'}
            description="vos quiz uniquement, triés par catégorie, quiz puis score" />

          <div className="filtres-boutons" role="tablist" aria-label="Choisir un quiz">
            {dansCategorie.map((q) => (
              <button key={q.id} type="button" role="tab" aria-selected={q.id === quizId}
                className={`pastille-bouton${q.id === quizId ? ' actif' : ''}`}
                onClick={() => setUrl({ ...(categorieId && { categorie: categorieId }), quiz: q.id })}>
                {q.titre}
              </button>
            ))}
          </div>
          <RapportQuiz key={quizId} quizId={quizId} titreQuiz={jouables.find((q) => q.id === quizId)?.titre ?? 'quiz'} />
        </>
      )}
    </>
  )
}
