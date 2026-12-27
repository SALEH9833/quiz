import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { LienRetour } from '../composants/LienRetour.jsx'
import { Icone } from '../composants/Icone.jsx'
import { formaterDuree } from '../outils/format.js'
import { estTapee } from '../outils/statuts.js'
import { formaterNombre } from '../outils/nombre.js'
import { motsTapes, variantes } from '../outils/trous.js'
import { Annonce } from '../composants/Annonce.jsx'
import { copierTexte } from '../outils/pressePapiers.js'
import { Note } from '../composants/Note.jsx'
import { texteNote } from '../outils/note.js'
import { BandeauEssai } from './Partie.jsx'
import { ImageReponse, TexteMath } from '../composants/TexteMath.jsx'
import { pluriel, t } from '../outils/langue.js'

// BF-P06 : la correction complète, seulement une fois la partie terminée
export function Resultat() {
  const { id } = useParams()
  const { utilisateur } = useSession()
  const resultat = useApi(`/parties/${id}/resultat`)
  const naviguer = useNavigate()

  if (resultat.chargement) return <Chargement />
  if (resultat.erreur?.statut === 409) return <Navigate to={`/partie/${id}`} replace />   // pas finie
  if (resultat.erreur?.statut === 404 || resultat.erreur?.statut === 400) {
    return (
      <section className="page">
        <h1>{t('Résultat introuvable')}</h1>
        <Link to="/">{t('Voir les quiz')}</Link>
      </section>
    )
  }
  if (resultat.erreur) return <MessageErreur erreur={resultat.erreur} reessayer={resultat.recharger} />

  const r = resultat.donnees
  if (r.examen) {
    // Un examen : le score seulement, sans correction ni partage (les autres élèves ne doivent rien apprendre)
    return (
      <section className="page-vide">
        <span className={`icone-tuile icone-tuile-grande${r.exclue ? ' icone-tuile-erreur' : ''}`}><Icone nom={r.exclue ? 'alerte' : 'examen'} taille={32} /></span>
        <h1>{r.exclue ? t('Exclu de l’examen') : t('Examen rendu')}</h1>
        <p className="introduction">{t('{quiz} : {bonnes} / {total} bonnes réponses.', { quiz: r.quiz, bonnes: r.bonnesReponses, total: r.nombreQuestions })}</p>
        <Note obtenus={r.pointsObtenus} total={r.pointsTotal} grande />
        <Link to="/profil/examens" className="bouton bouton-pilule">{t('Mes examens')}</Link>
      </section>
    )
  }
  // Mode essai : une nouvelle partie d'essai du même quiz
  const essayerEncore = () => api.post('/parties/essai', { quizId: r.quizId })
    .then((p) => naviguer(`/partie/${p.partieId}`)).catch(() => {})
  return (
    <section className="page-resultat">
      {r.essai
        ? <LienRetour to={`/createur/quiz/${r.quizId}`}>{t('Retour à l’éditeur')}</LienRetour>
        : <LienRetour to={`/quiz/${r.quizId}`}>{t('Fiche du quiz')}</LienRetour>}

      <div className="plateau plateau-bilan">
        <p className="plateau-categorie">{r.quiz}</p>
        <p className="bilan-message">{t('Partie terminée')}</p>
        <p className="bilan-score">{r.score}<small>{' '}{t('points')}</small></p>
        <div className="bilan-pastilles" aria-label={t('{bonnesReponses} bonnes réponses sur {nombreQuestions}', { bonnesReponses: r.bonnesReponses, nombreQuestions: r.nombreQuestions })}>
          {r.questions.map((q) => (q.correcte === null
            ? <span key={q.ordre} className="sondage" title={t('Sondage, hors score')}><Icone nom="graphique" taille={16} /></span>
            : <span key={q.ordre} className={q.correcte ? 'juste' : 'faux'}><Icone nom={q.correcte ? 'juste' : 'faux'} taille={16} /></span>))}
        </div>
        <p className="bilan-detail">{t('{bonnes} sur {total}', { bonnes: pluriel(r.bonnesReponses, 'bonne réponse', 'bonnes réponses'), total: r.nombreQuestions })} · {formaterDuree(r.dureeSecondes)}{r.pointsTotal > 0 && <>{' '}{t('· note {note}', { note: texteNote(r.pointsObtenus, r.pointsTotal) })}</>}</p>
        {r.essai ? (
          <div className="plateau-actions">
            <Link to={`/createur/quiz/${r.quizId}`} className="bouton bouton-pilule bouton-citron"><Icone nom="retour" taille={16} />{' '}{t('Retour à l’éditeur')}</Link>
            <button type="button" className="bouton bouton-pilule bouton-transparent" onClick={essayerEncore}>{t('Essayer encore')}</button>
          </div>
        ) : (
        <div className="plateau-actions">
          <Link to={`/jouer/${r.quizId}`} className="bouton bouton-pilule bouton-citron">{t('Rejouer')}{' '}<Icone nom="fleche" taille={16} /></Link>
          <Link to={`/classement?quiz=${r.quizId}`} className="bouton bouton-pilule bouton-transparent"><Icone nom="trophee" taille={16} />{' '}{t('Classement')}</Link>
          <Link to="/" className="bouton bouton-pilule bouton-transparent">{t('Autres quiz')}</Link>
        </div>
        )}
        {!utilisateur && !r.essai && (
          <p className="alerte alerte-plateau">
            {t('Partie jouée sans compte : elle n’apparaît pas au classement.')}{' '}<Link to="/inscription">{t('Créer un compte')}</Link>
          </p>
        )}
      </div>

      {r.essai && <BandeauEssai />}
      {r.jetonPartage && <Partager jeton={r.jetonPartage} titre={r.quiz} score={r.score} />}

      {!r.essai && <Annonce />}

      <h2>{t('Correction')}</h2>
      <ol className="correction">
        {r.questions.map((q) => (
          <li key={q.ordre} className={`carte ${q.correcte === null ? 'question-sondage' : q.correcte ? 'question-juste' : 'question-fausse'}`}>
            <p className="correction-entete">
              <span className="correction-question">
                <Icone nom={q.correcte === null ? 'graphique' : q.correcte ? 'juste' : 'faux'} taille={16} />{' '}{t('Question')}{' '}{q.ordre}
              </span>
              <span className="correction-points">{q.correcte === null ? t('Sondage') : q.correcte ? `+${q.points} pts` : t('0 pts')}</span>
            </p>
            <TexteMath as="p" className="correction-enonce" dir="auto" texte={q.enonce} />
            {q.type === 'TROUS' && <TrousEleve reponses={q.reponses} mots={motsTapes(q.texteSaisi)} />}
            {estTapee(q.type) && (
              <p className={`correction-saisie ${q.correcte ? 'est-correcte' : 'choisie-fausse'}`}>
                {t('Votre réponse :')}{' '}<strong>{q.texteSaisi ?? t('(aucune)')}</strong>
              </p>
            )}
            {q.type === 'REPONSE_COURTE' && <p className="correction-acceptees">{t('Réponses acceptées :')}</p>}
            {q.type === 'NUMERIQUE' && <p className="correction-acceptees">{t('Réponse attendue :')}</p>}
            {q.type === 'ORDRE' && <OrdreEleve reponses={q.reponses} />}
            {q.type === 'ORDRE' && !q.correcte && <p className="correction-acceptees">{t('Le bon ordre :')}</p>}
            {!(q.type === 'ORDRE' && q.correcte) && q.type !== 'TROUS' && <ul className="correction-reponses">
              {q.reponses.map((rep, i) => (
                <li key={rep.id} className={rep.estCorrecte ? 'est-correcte' : rep.choisie ? (q.type === 'SONDAGE' ? 'choisie' : 'choisie-fausse') : ''}>
                  <span className="lettre-mini">{q.type === 'ORDRE' ? i + 1 : estTapee(q.type) ? <Icone nom="juste" taille={12} /> : 'ABCDEF'[i]}</span>
                  <span dir="auto" className="texte-reponse"><ImageReponse src={rep.image} />{q.type === 'NUMERIQUE' ? formaterNombre(rep.texte, q.marge) : <TexteMath texte={rep.texte} />}</span>
                  {rep.choisie && !estTapee(q.type) && q.type !== 'ORDRE' && <em>{t('votre choix')}</em>}
                </li>
              ))}
            </ul>}
            {q.explication && <TexteMath as="p" className="retour-explication" dir="auto" texte={q.explication} />}
          </li>
        ))}
      </ol>
    </section>
  )
}

// Un mot selon le nombre de bonnes réponses
// BF-P07 : un lien public, qui ne montre que le pseudo et le score (RG-15)
function Partager({ jeton, titre, score }) {
  const lien = `${window.location.origin}/partage/${jeton}`
  const [copie, setCopie] = useState(false)

  async function copier() {
    await copierTexte(lien)
    setCopie(true)
    setTimeout(() => setCopie(false), 2000)
  }

  return (
    <div className="carte partage">
      <h2 className="titre-carte">{t('Partager mon score')}</h2>
      <div className="partage-ligne">
        <input type="text" readOnly value={lien} aria-label={t('Lien de partage')} onFocus={(e) => e.target.select()} />
        <button type="button" className="bouton bouton-secondaire" onClick={copier}>{copie ? t('Copié !') : t('Copier')}</button>
        {navigator.share && (
          <button
            type="button"
            className="bouton bouton-secondaire"
            onClick={() => navigator.share({ title: titre, text: t('J\'ai fait {score} points au quiz « {titre} » !', { score, titre }), url: lien }).catch(() => {})}
          >
            {t('Partager…')}
          </button>
        )}
      </div>
    </div>
  )
}

// Remettre dans l'ordre : l'ordre donné par l'élève, chaque élément vert s'il est à sa bonne place
function OrdreEleve({ reponses }) {
  const rangs = reponses.map((r, i) => ({ ...r, bonRang: i + 1 })).filter((r) => r.position).sort((a, b) => a.position - b.position)
  if (rangs.length === 0) return <p className="correction-saisie choisie-fausse">{t('Votre ordre :')}{' '}<strong>{t('(aucun, temps écoulé)')}</strong></p>
  return (
    <>
      <p className="correction-acceptees">{t('Votre ordre :')}</p>
      <ul className="correction-reponses">
        {rangs.map((r) => (
          <li key={r.id} className={r.position === r.bonRang ? 'est-correcte' : 'choisie-fausse'}>
            <span className="lettre-mini">{r.position}</span><span dir="auto" className="texte-reponse">{r.texte}</span>
            {r.position === r.bonRang ? <Icone nom="juste" taille={16} className="icone-juste" /> : <em>{t('place')}{' '}{r.bonRang}</em>}
          </li>
        ))}
      </ul>
    </>
  )
}

// Texte à trous : pour chaque trou, le mot de l'élève (vert s'il est bon) et ce qui était attendu
function TrousEleve({ reponses, mots }) {
  return (
    <ul className="correction-reponses">
      {reponses.map((r, i) => (
        <li key={r.id} className={r.choisie ? 'est-correcte' : 'choisie-fausse'}>
          <span className="lettre-mini">{i + 1}</span>
          <strong dir="auto">{mots[i] || t('(vide)')}</strong>
          {r.choisie ? <Icone nom="juste" taille={16} className="icone-juste" /> : <em>{t('attendu :')}{' '}{variantes(r.texte)}</em>}
        </li>
      ))}
    </ul>
  )
}
