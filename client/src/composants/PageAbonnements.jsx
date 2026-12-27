import { Link } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { Avatar } from './Avatar.jsx'
import { BadgeNiveau } from './BadgeNiveau.jsx'
import { Chargement } from './Chargement.jsx'
import { EnTetePage } from './EnTetePage.jsx'
import { EtatVide } from './EtatVide.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'
import { nomCategorie } from '../outils/categories.js'

// Mes abonnements : le fil des nouveaux quiz de mes professeurs, et la liste des professeurs suivis
// (avec ou sans e-mail à chaque nouveau quiz, et se désabonner)
export function PageAbonnements() {
  const { donnees, erreur, chargement, recharger } = useApi('/mes-abonnements')
  const action = useEnvoi()
  const courriels = (p) => action.envoyer(() => api.patch(`/mes-abonnements/${p.pseudo}`, { courriels: !p.courriels })).then(recharger).catch(() => {})
  function desabonner(p) {
    if (!window.confirm(t('Ne plus suivre {pseudo} ?', { pseudo: p.pseudo }))) return
    action.envoyer(() => api.supprimer(`/profs/${p.pseudo}/abonnement`)).then(recharger).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre={t('Mes abonnements')} resume={t('Les nouveaux quiz et cours des professeurs que vous suivez, du plus récent au plus ancien.')} />
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur ?? action.erreur} reessayer={recharger} />
      {donnees && donnees.profs.length === 0 && (
        <EtatVide icone="utilisateurs" titre={t('Vous ne suivez encore personne')}
          texte={t('Sur la page d’un professeur, « S’abonner » fait arriver ses nouveaux quiz ici.')}>
          <Link to="/cours?vue=profs" className="bouton bouton-pilule bouton-citron">{t('Voir les professeurs')}</Link>
        </EtatVide>
      )}
      {donnees?.fil.length > 0 && (
        <section className="carte page-abonnements-carte fil-abonnements" aria-labelledby="titre-fil">
          <h2 id="titre-fil">{t('Nouveautés')}</h2>
          <ul>
            {donnees.fil.map((q) => (
              <li key={`${q.type}${q.id}`}>
                <Link to={q.type === 'COURS' ? `/cours/${q.id}` : `/quiz/${q.id}`} className="fil-quiz-titre" dir="auto">
                  <span className="fil-type">{q.type === 'COURS' ? t('Cours') : t('Quiz')}</span> {q.titre}
                </Link>
                <span className="meta">
                  <Link to={`/prof/${q.createur}`}>{q.createur}</Link> · {nomCategorie(q.categorie)}{q.type !== 'COURS' && <> · {pluriel(q.nombreQuestions, 'question')}</>} · {formaterDateCourte(q.publieLe)}
                </span>
                <BadgeNiveau niveau={q.niveau} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {donnees?.profs.length > 0 && (
        <section className="carte page-abonnements-carte" aria-labelledby="titre-suivis">
          <h2 id="titre-suivis">{pluriel(donnees.profs.length, 'professeur suivi', 'professeurs suivis')}</h2>
          <ul className="liste-suivis">
            {donnees.profs.map((p) => (
              <li key={p.pseudo}>
                <Avatar utilisateur={p} />
                <div>
                  {p.visible ? <Link to={`/prof/${p.pseudo}`}><strong>{p.pseudo}</strong></Link> : <strong>{p.pseudo}</strong>}
                  {p.matiere && <small className="meta" dir="auto"> · {p.matiere}</small>}
                </div>
                <label className="interrupteur interrupteur-petit">
                  <input type="checkbox" role="switch" checked={p.courriels} disabled={action.envoi} onChange={() => courriels(p)} />
                  <span className="interrupteur-piste" aria-hidden="true" />
                  {t('E-mail')}
                </label>
                <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={() => desabonner(p)}>
                  {t('Ne plus suivre')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
