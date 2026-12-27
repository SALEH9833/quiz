import { Link, useSearchParams } from 'react-router'
import { parametres } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { t } from '../../outils/langue.js'
import { nomCategorie } from '../../outils/categories.js'

const FILTRES = [
  { valeur: 'PUBLIE', libelle: t('Publiés') },
  { valeur: 'REFUSE', libelle: t('Retirés') },
  { valeur: 'BROUILLON', libelle: t('Brouillons') },
  { valeur: 'ARCHIVE', libelle: t('Archivés') },
  { valeur: 'TOUS', libelle: t('Tous') },
]

// BF-A01, BF-A02 : les professeurs publient eux-mêmes (après la vérification automatique) ;
// l'administration relit après coup les quiz publiés et retire, avec un motif, ceux qui ne vont pas.
export function AdminQuiz() {
  const [url, setUrl] = useSearchParams()
  const statut = url.get('statut') ?? 'PUBLIE'
  const { donnees, erreur, chargement, recharger } = useApi(`/admin/quiz${parametres({ statut: statut === 'TOUS' ? '' : statut })}`)

  return (
    <>
      <EnTetePage titre={t('Quiz')}
        resume={t('Les professeurs publient eux-mêmes leurs quiz, après une vérification automatique (nombre de questions, bonnes réponses, langage). Relisez les quiz publiés et retirez ceux qui ne vont pas, avec un motif envoyé au professeur.')} />
      <div className="barre-outils">
        <Segments libelle={t('Filtrer par statut')} valeur={statut} options={FILTRES}
          changer={(s) => setUrl(s === 'PUBLIE' ? {} : { statut: s })} />
        {donnees && <span className="liste-compte">{pluriel(donnees.length, 'quiz')}</span>}
      </div>

      {chargement && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees?.length === 0 && (
        <EtatVide icone="bouclier" titre={t('Aucun quiz')} texte={t('Aucun quiz n’a ce statut.')} />
      )}
      {donnees?.length > 0 && (
        <ul className="grille-cartes">
          {donnees.map((q) => (
            <li key={q.id} className="carte-element">
              <div className="carte-element-haut">
                <span className="icone-tuile"><Icone nom="quiz" /></span>
                <div className="carte-element-titre">
                  <strong>{q.titre}</strong>
                  <small>{t('par')}{' '}{q.createur}</small>
                </div>
              </div>
              <div className="carte-element-meta">
                <BadgeStatut statut={q.statut} />
                {q.statut === 'PUBLIE' && <span>{q.mode === 'PRIVE' ? t('Privé') : t('Public')}</span>}
                <span>{nomCategorie(q.categorie)}</span>
                <span>{pluriel(q.nombreQuestions, 'question')}</span>
                <span>{formaterDateCourte(q.publieLe ?? q.creeLe)}</span>
              </div>
              <div className="carte-actions">
                <Link to={`/admin/quiz/${q.id}`} className="bouton bouton-petit">
                  {t('Relire')}{' '}<Icone nom="fleche" taille={16} />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
