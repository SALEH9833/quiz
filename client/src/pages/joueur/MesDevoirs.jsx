import { useNavigate } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { Note } from '../../composants/Note.jsx'
import { formaterDuree, pluriel } from '../../outils/format.js'
import { formaterEcheance } from '../../outils/echeance.js'
import { t } from '../../outils/langue.js'

const STATUTS = {
  A_FAIRE: { libelle: t('À faire'), classe: 'statut-soumis' },
  EN_COURS: { libelle: t('Commencé'), classe: 'statut-soumis' },
  RENDU: { libelle: t('Rendu'), classe: 'statut-publie' },
  MANQUE: { libelle: t('Pas rendu'), classe: 'statut-refuse' },
  EXCLU: { libelle: t('Exclu'), classe: 'statut-refuse' },
}

// Les devoirs donnés à mes classes : à faire (avec la date limite), puis rendus avec ma note
export function MesDevoirs() {
  const { donnees, erreur, chargement, recharger } = useApi('/mes-devoirs')
  const action = useEnvoi()
  const naviguer = useNavigate()

  // Entrer dans le devoir sous mon nom, puis la salle habituelle (le test commence tout de suite)
  const faire = (d) => action.envoyer(() => api.post(`/mes-devoirs/${d.id}/ouvrir`))
    .then((r) => naviguer(`/rejoindre/${r.code}`)).catch(() => {})

  const aFaire = donnees?.filter((d) => d.statut === 'A_FAIRE' || d.statut === 'EN_COURS') ?? []
  const autres = donnees?.filter((d) => !aFaire.includes(d)) ?? []

  return (
    <>
      <EnTetePage titre={t('Mes devoirs')} resume={t('Les devoirs que vos professeurs donnent à vos classes, et vos notes.')} />
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur ?? action.erreur} reessayer={erreur ? recharger : undefined} />
      {donnees?.length === 0 && (
        <EtatVide icone="accueil" titre={t('Aucun devoir pour l’instant')} texte={t('Quand un professeur donne un devoir à une de vos classes, il apparaît ici.')} />
      )}
      {aFaire.length > 0 && <h2 className="titre-section">{t('À faire')}</h2>}
      {aFaire.length > 0 && (
        <ul className="grille-cartes grille-cartes-larges">
          {aFaire.map((d) => (
            <li key={d.id} className="carte-element carte-devoir-a-faire">
              <EnteteDevoir d={d} />
              <div className="carte-element-meta">
                <span>{pluriel(d.nombreQuestions, 'question')}{' '}{t('· environ')}{' '}{formaterDuree(d.dureeTotale)}</span>
                <strong><Icone nom="chrono" taille={14} /> {d.echeance ? t('Avant le {v1}', { v1: formaterEcheance(d.echeance) }) : t('Sans date limite')}</strong>
              </div>
              <div className="carte-actions">
                <button type="button" className="bouton bouton-citron bouton-petit" disabled={action.envoi} onClick={() => faire(d)}>
                  <Icone nom="jouer" taille={16} /> {d.statut === 'EN_COURS' ? t('Reprendre le devoir') : t('Faire le devoir')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {autres.length > 0 && <h2 className="titre-section">{t('Rendus et passés')}</h2>}
      {autres.length > 0 && (
        <ul className="grille-cartes grille-cartes-larges">
          {autres.map((d) => (
            <li key={d.id} className="carte-element">
              <EnteteDevoir d={d} />
              <div className="carte-element-meta">
                {d.statut === 'RENDU' || d.statut === 'EXCLU'
                  ? <Note obtenus={d.pointsObtenus} total={d.pointsTotal} />
                  : <span>{t('Pas rendu')}{d.echeance ? t(' (date limite : {v1})', { v1: formaterEcheance(d.echeance) }) : ''}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function EnteteDevoir({ d }) {
  return (
    <div className="carte-element-haut">
      <span className="icone-tuile"><Icone nom="accueil" /></span>
      <div className="carte-element-titre">
        <strong>{d.titre}</strong>
        <small>{t('Classe')}{' '}{d.classe} · {d.professeur}</small>
      </div>
      <span className={`badge ${STATUTS[d.statut].classe}`}>{STATUTS[d.statut].libelle}</span>
    </div>
  )
}
