import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { pluriel } from '../../outils/format.js'
import { t } from '../../outils/langue.js'

const STATUTS_EXAMEN = { BROUILLON: t('En préparation'), PUBLIE: t('Ouvert'), ARCHIVE: t('Fermé') }

// Mes examens : les quiz privés pour mes élèves, avec les écarts à regarder
export function Examens() {
  const { donnees, erreur, chargement, recharger } = useApi('/createur/examens')
  return (
    <>
      <EnTetePage titre={t('Examens')} resume={<>{t('Des quiz privés pour vos élèves, passés en plein écran sous surveillance.')}{' '}<Link to="/surveillance-des-examens">{t('Ce que la surveillance voit, et ses limites')}</Link>.</>}>
        <Link to="/createur/nouveau?mode=EXAMEN" className="bouton bouton-pilule"><Icone nom="plus" taille={16} />{' '}{t('Nouvel examen')}</Link>
      </EnTetePage>
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees?.length === 0 && (
        <EtatVide icone="examen" titre={t('Aucun examen pour l’instant')}
          texte={t('Créez un quiz de type « Examen privé », ajoutez vos élèves, puis ouvrez-le.')}>
          <Link to="/createur/nouveau?mode=EXAMEN" className="bouton bouton-pilule"><Icone nom="plus" taille={16} />{' '}{t('Créer un examen')}</Link>
        </EtatVide>
      )}
      {donnees?.length > 0 && (
        <ul className="grille-cartes grille-cartes-larges">
          {donnees.map((x) => (
            <li key={x.id} className="carte-element">
              <div className="carte-element-haut">
                <span className="icone-tuile"><Icone nom="examen" /></span>
                <div className="carte-element-titre">
                  <strong>{x.titre}</strong>
                  <small>{x.categorie} · {pluriel(x.nombreQuestions, 'question')}</small>
                </div>
                <BadgeStatut statut={x.statut} libelle={STATUTS_EXAMEN[x.statut]} />
              </div>
              <div className="carte-element-meta">
                <span>{pluriel(x.nombreEleves, 'élève')}</span>
                <span>{pluriel(x.termines, 'copie rendue', 'copies rendues')}</span>
                {x.exclusions > 0 && <span className="texte-danger">{pluriel(x.exclusions, 'exclusion')}</span>}
                {x.incidentsNonVus > 0 && <span className="badge statut-refuse">{pluriel(x.incidentsNonVus, 'nouvel écart', 'nouveaux écarts')}</span>}
              </div>
              <div className="carte-actions">
                <Link to={`/createur/examens/${x.id}`} className="bouton bouton-petit">{t('Élèves et résultats')}{' '}<Icone nom="fleche" taille={16} /></Link>
                {x.statut === 'BROUILLON' && (
                  <Link to={`/createur/quiz/${x.id}`} className="bouton bouton-secondaire bouton-petit"><Icone nom="modifier" taille={16} />{' '}{t('Questions')}</Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
