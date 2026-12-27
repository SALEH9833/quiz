import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { BarreReussite } from '../../composants/BarreReussite.jsx'
import { BarreTri, Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { exporterCsv, exporterExcel, exporterPdf } from '../../outils/export.js'
import { formaterDateCourte, formaterDuree, pluriel } from '../../outils/format.js'
import { trier } from '../../outils/tri.js'
import { LIBELLES_INCIDENT } from '../../outils/incidents.js'
import { InvitationExamen } from './InvitationExamen.jsx'
import { Note } from '../../composants/Note.jsx'
import { LOCALE, t } from '../../outils/langue.js'

const STATUTS = {
  A_PASSER: { libelle: t('À passer'), classe: 'statut-brouillon' },
  EN_COURS: { libelle: t('En cours'), classe: 'statut-soumis' },
  TERMINE: { libelle: t('Terminé'), classe: 'statut-publie' },
  EXCLU: { libelle: t('Exclu'), classe: 'statut-refuse' },
}
const FILTRES = [{ valeur: '', libelle: t('Tous') }, ...Object.entries(STATUTS).map(([valeur, s]) => ({ valeur, libelle: s.libelle }))]
const TRIS = [
  { cle: 'joueur', libelle: t('Nom'), valeur: (e) => e.pseudo, sens: 'asc' },
  { cle: 'score', libelle: t('Score'), valeur: (e) => e.score ?? -1, sens: 'desc' },
  { cle: 'statut', libelle: t('Statut'), valeur: (e) => e.statut, sens: 'asc' },
  { cle: 'incidents', libelle: t('Écarts'), valeur: (e) => e.incidents.length, sens: 'desc' },
]

// Un examen : ses élèves (ajout par pseudo ou e-mail), leur avancement, leurs écarts, et l'export des résultats
export function Examen() {
  const { id } = useParams()
  const { donnees, erreur, chargement, recharger } = useApi(`/createur/examens/${id}`)
  const action = useEnvoi()
  const [saisie, setSaisie] = useState('')
  const [filtre, setFiltre] = useState('')
  const [tri, setTri] = useState({ cle: 'joueur', sens: 'asc' })

  // Ouvrir la page = le professeur a vu les nouveaux écarts
  useEffect(() => { api.post(`/createur/examens/${id}/incidents/vus`).catch(() => {}) }, [id])

  const agir = (appel, confirmation) => {
    if (confirmation && !window.confirm(confirmation)) return
    action.envoyer(appel).then(recharger).catch(() => {})
  }
  function ajouter(e) {
    e.preventDefault()
    action.envoyer(() => api.post(`/createur/examens/${id}/eleves`, { identifiant: saisie }))
      .then(() => { setSaisie(''); recharger() }).catch(() => {})
  }

  if (chargement && !donnees) return <Chargement />
  if (erreur) return <><LienRetour to="/createur/examens">{t('Examens')}</LienRetour><MessageErreur erreur={erreur} reessayer={recharger} /></>
  const { examen, eleves } = donnees
  const visibles = trier(eleves.filter((e) => !filtre || e.statut === filtre), TRIS, tri)
  const compte = (s) => eleves.filter((e) => e.statut === s).length

  function exporter(format) {
    const lignes = visibles.map((e) => ({
      joueur: e.pseudo, invite: false, score: e.score ?? 0, bonnesReponses: e.bonnesReponses, nombreQuestions: e.nombreQuestions,
      pointsObtenus: e.pointsObtenus, pointsTotal: e.pointsTotal,
      dureeSecondes: e.dureeSecondes ?? 0, termineeLe: e.termineeLe ?? e.ajouteLe,
      statut: STATUTS[e.statut].libelle, incidents: e.incidents.map((i) => LIBELLES_INCIDENT[i.type]).join(' ; '),
    }))
    const options = { examen: true }
    if (format === 'csv') exporterCsv(lignes, examen.titre, options)
    if (format === 'excel') exporterExcel(lignes, examen.titre, options)
    if (format === 'pdf') exporterPdf(lignes, examen.titre, TRIS.find((tx) => tx.cle === tri.cle).libelle.toLowerCase(), options)
  }

  return (
    <>
      <LienRetour to="/createur/examens">{t('Examens')}</LienRetour>
      <EnTetePage titre={examen.titre} surTitre={t('Examen privé')}
        resume={t('{categorie} · {v1} · {v2} au total', { categorie: examen.categorie, v1: pluriel(examen.nombreQuestions, 'question'), v2: formaterDuree(examen.dureeTotale) })}>
        {examen.statut === 'BROUILLON' && (
          <>
            <Link to={`/createur/quiz/${id}`} className="bouton bouton-pilule bouton-secondaire"><Icone nom="modifier" taille={16} />{' '}{t('Questions')}</Link>
            <button type="button" className="bouton bouton-pilule bouton-citron" disabled={action.envoi}
              onClick={() => agir(() => api.post(`/createur/examens/${id}/ouvrir`), t('Ouvrir l’examen ? Les questions ne pourront plus être modifiées.'))}>
              {t('Ouvrir l’examen')}
            </button>
          </>
        )}
        {examen.statut === 'PUBLIE' && (
          <button type="button" className="bouton bouton-pilule bouton-danger" disabled={action.envoi}
            onClick={() => agir(() => api.post(`/createur/examens/${id}/fermer`), t('Fermer l’examen ? Les parties en cours s’arrêteront.'))}>
            {t('Fermer l’examen')}
          </button>
        )}
        {examen.statut === 'ARCHIVE' && (
          <>
            <button type="button" className="bouton bouton-pilule" disabled={action.envoi}
              onClick={() => agir(() => api.post(`/createur/examens/${id}/ouvrir`))}>{t('Rouvrir')}</button>
            <RendrePublic examenId={id} />
          </>
        )}
      </EnTetePage>

      <div className="cartes-chiffres">
        <div className="carte-chiffre"><span>{t('Élèves')}</span><strong>{eleves.length}</strong></div>
        <div className="carte-chiffre"><span>{t('Copies rendues')}</span><strong>{compte('TERMINE')}</strong></div>
        <div className="carte-chiffre"><span>{t('En cours')}</span><strong>{compte('EN_COURS')}</strong></div>
        <div className="carte-chiffre"><span>{t('Exclus')}</span><strong>{compte('EXCLU')}</strong></div>
      </div>

      <MessageErreur erreur={action.erreur} />

      {examen.statut !== 'ARCHIVE' && <InvitationExamen examen={examen} recharger={recharger} />}

      {examen.statut !== 'ARCHIVE' && (
        <form className="carte carte-ajout-ligne" onSubmit={ajouter}>
          <span className="icone-tuile"><Icone nom="utilisateur" /></span>
          <input className="champ-nu" placeholder={t('Pseudo ou e-mail de l’élève (un seul élève = un test individuel)')}
            aria-label={t('Pseudo ou e-mail de l’élève')} required minLength={3} maxLength={255} value={saisie} onChange={(e) => setSaisie(e.target.value)} />
          <button type="submit" className="bouton bouton-pilule" disabled={action.envoi}><Icone nom="plus" taille={16} />{' '}{t('Ajouter')}</button>
        </form>
      )}

      {examen.statut !== 'ARCHIVE' && <InscrireClasse examenId={id} agir={agir} envoi={action.envoi} />}

      <section className="carte">
        <h2 className="titre-carte">{t('Élèves')}</h2>
        {eleves.length === 0 ? (
          <EtatVide icone="utilisateurs" titre={t('Aucun élève inscrit')} texte={t('Ajoutez vos élèves par leur pseudo ou leur e-mail : ils doivent avoir un compte joueur.')} />
        ) : (
          <>
            <div className="barre-outils">
              <Segments libelle={t('Statut')} valeur={filtre} changer={setFiltre} options={FILTRES} />
              <div className="exports" role="group" aria-label={t('Exporter')}>
                <span>{t('Exporter')}</span>
                {['csv', 'excel', 'pdf'].map((f) => (
                  <button key={f} type="button" className="bouton bouton-secondaire bouton-petit" disabled={!visibles.length} onClick={() => exporter(f)}>
                    <Icone nom={f === 'csv' ? 'telecharger' : f} taille={16} /> {f === 'csv' ? t('CSV') : f === 'excel' ? t('Excel') : t('PDF')}
                  </button>
                ))}
              </div>
            </div>
            <BarreTri tris={TRIS} tri={tri} changer={setTri} compte={pluriel(visibles.length, 'élève')} />
            <ul className="grille-cartes grille-cartes-larges">
              {visibles.map((e) => (
                <li key={e.id} className={`carte-element${e.statut === 'EXCLU' ? ' carte-exclue' : ''}`}>
                  <div className="carte-element-haut">
                    <span className="carte-joueur-avatar">{e.pseudo[0].toUpperCase()}</span>
                    <div className="carte-element-titre">
                      <strong>{e.pseudo}</strong>
                      <small>{e.termineeLe ? `rendu le ${formaterDateCourte(e.termineeLe)}` : `inscrit le ${formaterDateCourte(e.ajouteLe)}`}
                        {e.tentatives > 1 && ` · ${e.tentativesUtilisees}/${e.tentatives} tentatives`}</small>
                    </div>
                    <span className={`badge ${STATUTS[e.statut].classe}`}>{STATUTS[e.statut].libelle}</span>
                  </div>
                  {e.partieId && (
                    <div className="examen-resultat">
                      <span className="carte-joueur-score">{e.score}<small>{t('pts')}</small></span>
                      <BarreReussite bonnes={e.bonnesReponses} total={e.nombreQuestions} />
                      <Note obtenus={e.pointsObtenus} total={e.pointsTotal} />
                      {e.dureeSecondes != null && <small><Icone nom="chrono" taille={14} /> {formaterDuree(e.dureeSecondes)}</small>}
                    </div>
                  )}
                  {e.incidents.length > 0 && (
                    <ul className="incidents">
                      {e.incidents.map((i) => (
                        <li key={i.survenuLe} className={i.vu ? '' : 'nouveau'}>
                          <Icone nom="alerte" taille={14} />
                          <span>{new Date(i.survenuLe).toLocaleString(LOCALE, { dateStyle: 'short', timeStyle: 'medium' })} : {LIBELLES_INCIDENT[i.type]}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {(e.statut === 'EXCLU' && examen.statut === 'PUBLIE' && e.tentativesUtilisees >= e.tentatives) || !e.partieId ? (
                    <div className="carte-actions">
                      {e.statut === 'EXCLU' && (
                        <button type="button" className="bouton bouton-petit" disabled={action.envoi}
                          onClick={() => agir(() => api.post(`/createur/examens/${id}/eleves/${e.id}/tentative`), t('Autoriser {pseudo} à recommencer l’examen ?', { pseudo: e.pseudo }))}>
                          <Icone nom="rejouer" taille={16} />{' '}{t('Autoriser une nouvelle tentative')}
                        </button>
                      )}
                      {!e.partieId && (
                        <button type="button" className="bouton bouton-danger bouton-petit pousse-droite" disabled={action.envoi}
                          onClick={() => agir(() => api.supprimer(`/createur/examens/${id}/eleves/${e.id}`), t('Retirer {pseudo} de l’examen ?', { pseudo: e.pseudo }))}>
                          <Icone nom="supprimer" taille={16} />{' '}{t('Retirer')}
                        </button>
                      )}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  )
}

// Inscrire d'un coup tous les élèves d'une de mes classes
function InscrireClasse({ examenId, agir, envoi }) {
  const classes = useApi('/createur/classes')
  const [classeId, setClasseId] = useState('')
  if (!classes.donnees?.length) return null
  return (
    <form className="carte carte-ajout-ligne" onSubmit={(e) => {
      e.preventDefault()
      const c = classes.donnees.find((x) => x.id === classeId)
      agir(() => api.post(`/createur/examens/${examenId}/classe`, { classeId }), t('Inscrire les {nombreEleves} élèves de la classe « {nom} » ? Chacun reçoit un e-mail.', { nombreEleves: c.nombreEleves, nom: c.nom }))
    }}>
      <span className="icone-tuile"><Icone nom="utilisateurs" /></span>
      <select className="champ-nu" aria-label={t('Une de mes classes')} value={classeId} onChange={(e) => setClasseId(e.target.value)}>
        <option value="">{t('Ou inscrire toute une classe…')}</option>
        {classes.donnees.map((c) => <option key={c.id} value={c.id}>{c.nom} ({pluriel(c.nombreEleves, 'élève')})</option>)}
      </select>
      <button type="submit" className="bouton bouton-pilule" disabled={envoi || !classeId}><Icone nom="plus" taille={16} />{' '}{t('Inscrire la classe')}</button>
    </form>
  )
}

// Un examen fermé peut devenir un quiz public : une copie, publiée tout de suite si la vérification passe (l'examen et ses notes restent)
function RendrePublic({ examenId }) {
  const naviguer = useNavigate()
  const mesQuiz = useApi('/createur/quiz')
  const action = useEnvoi()
  const copie = mesQuiz.donnees?.find((q) => q.copieDe === examenId)
  if (!mesQuiz.donnees) return null
  if (copie) return <Link to={`/createur/quiz/${copie.id}`} className="bouton bouton-pilule bouton-secondaire"><Icone nom="site" taille={16} />{' '}{t('Sa version publique')}</Link>
  function rendrePublic() {
    if (!window.confirm(t('Rendre cet examen public ? Une copie (questions et réponses) est publiée tout de suite si la vérification automatique passe, sinon elle reste en brouillon pour que vous la corrigiez ; l’examen et ses résultats ne changent pas.'))) return
    action.envoyer(() => api.post(`/createur/examens/${examenId}/rendre-public`)).then((r) => naviguer(`/createur/quiz/${r.quizId}`)).catch(() => {})
  }
  return (
    <>
      <button type="button" className="bouton bouton-pilule bouton-citron" disabled={action.envoi} onClick={rendrePublic}>
        <Icone nom="site" taille={16} />{' '}{t('Rendre public')}
      </button>
      <MessageErreur erreur={action.erreur} />
    </>
  )
}
