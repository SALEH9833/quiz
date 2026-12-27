import { useSearchParams } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { ExportGroupe } from '../../composants/ExportGroupe.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { categoriesDe, idCategorie } from '../../outils/categories.js'
import { parametres } from '../../api.js'
import { LIBELLES_TYPE } from '../../outils/export.js'
import { RapportQuiz } from './RapportQuiz.jsx'
import { t } from '../../outils/langue.js'

// Mes rapports : je choisis une catégorie (parmi celles de MES quiz), un type (quiz en ligne, examen, session
// en direct) et une période, j'exporte tout d'un coup, ou j'ouvre le rapport détaillé d'un quiz.
// Le serveur ne renvoie jamais les parties des quiz d'un autre.
const TYPES = [{ valeur: '', libelle: t('Tous') }, ...Object.entries(LIBELLES_TYPE).map(([valeur, libelle]) => ({ valeur, libelle }))]

export function Rapports() {
  const [url, setUrl] = useSearchParams()
  const { donnees, erreur, chargement, recharger } = useApi('/createur/quiz')
  // Les quiz publiés d'abord, les archivés ensuite, puis les autres (une session se joue même sur un brouillon)
  const ordre = { PUBLIE: 0, ARCHIVE: 1 }
  const jouables = [...(donnees ?? [])].sort((a, b) => (ordre[a.statut] ?? 2) - (ordre[b.statut] ?? 2))
  const categories = categoriesDe(jouables)
  const categorieId = url.get('categorie') ?? ''
  const type = url.get('type') ?? ''
  const du = url.get('du') ?? ''
  const au = url.get('au') ?? ''
  const dansCategorie = jouables.filter((q) => !categorieId || idCategorie(q) === categorieId)
  const quizId = url.get('quiz') ?? dansCategorie[0]?.id ?? ''
  const categorie = categories.find((c) => c.id === categorieId)
  const filtres = parametres({ categorieId, type, du, au })
  const filtresQuiz = parametres({ type, du, au })
  // Changer un filtre garde les autres ; changer de catégorie oublie le quiz choisi
  const changer = (cle, valeur) => {
    const suivant = Object.fromEntries([...url.entries()].filter(([k]) => k !== cle && (cle !== 'categorie' || k !== 'quiz')))
    if (valeur) suivant[cle] = valeur
    setUrl(suivant)
  }
  const periode = du || au ? ` · ${du ? `du ${du.split('-').reverse().join('/')}` : ''}${au ? ` au ${au.split('-').reverse().join('/')}` : ''}` : ''
  const nomExport = `${categorie ? categorie.nom : t('toutes mes catégories')}${type ? ` · ${LIBELLES_TYPE[type]}` : ''}${periode}`

  return (
    <>
      <EnTetePage titre={t('Rapports')} resume={t('Filtrez par catégorie, type et période, puis exportez toutes les parties, ou ouvrez le rapport détaillé d’un quiz.')} />
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees && jouables.length === 0 && (
        <EtatVide icone="rapport" titre={t('Pas encore de rapport')} texte={t('Un rapport apparaît dès que vous avez créé un quiz.')} />
      )}
      {jouables.length > 0 && (
        <>
          <div className="barre-outils">
            <Segments libelle={t('Catégorie')} valeur={categorieId} changer={(c) => changer('categorie', c)}
              options={[{ valeur: '', libelle: t('Toutes'), nombre: jouables.length },
                ...categories.map((c) => ({ valeur: c.id, libelle: c.nom, nombre: c.nombre }))]} />
          </div>
          <div className="barre-outils filtres-rapport">
            <Segments libelle={t('Type')} valeur={type} changer={(t) => changer('type', t)} options={TYPES} />
            <label className="champ-date">{t('Du')}
              <input type="date" value={du} max={au || undefined} onChange={(e) => changer('du', e.target.value)} />
            </label>
            <label className="champ-date">{t('au')}
              <input type="date" value={au} min={du || undefined} onChange={(e) => changer('au', e.target.value)} />
            </label>
            {(type || du || au) && (
              <button type="button" className="bouton bouton-secondaire bouton-petit"
                onClick={() => setUrl(Object.fromEntries([...url.entries()].filter(([k]) => !['type', 'du', 'au'].includes(k))))}>
                {t('Effacer les filtres')}
              </button>
            )}
          </div>

          <ExportGroupe key={filtres || 'toutes'}
            chemin={`/createur/parties${filtres}`}
            nom={nomExport}
            description={t('vos quiz uniquement, triés par catégorie, quiz puis score')} />

          <div className="filtres-boutons" role="tablist" aria-label={t('Choisir un quiz')}>
            {dansCategorie.map((q) => (
              <button key={q.id} type="button" role="tab" aria-selected={q.id === quizId}
                className={`pastille-bouton${q.id === quizId ? ' actif' : ''}`}
                onClick={() => changer('quiz', q.id)}>
                {q.titre}
              </button>
            ))}
          </div>
          <RapportQuiz key={quizId + filtresQuiz} quizId={quizId} filtres={filtresQuiz}
            titreQuiz={jouables.find((q) => q.id === quizId)?.titre ?? 'quiz'} />
        </>
      )}
    </>
  )
}
