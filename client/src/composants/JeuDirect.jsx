import { useEffect, useEffectEvent, useState } from 'react'
import { api } from '../api.js'
import { Chrono } from './Chrono.jsx'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { Personnage } from './Personnage.jsx'
import { SaisieCourte } from './JeuQuestions.jsx'
import { estTapee } from '../outils/statuts.js'
import { formaterNombre } from '../outils/nombre.js'
import { RangerOrdre } from './RangerOrdre.jsx'
import { SaisieTrous } from './SaisieTrous.jsx'
import { motsTapes, variantes } from '../outils/trous.js'
import { ImageReponse, TexteMath } from './TexteMath.jsx'
import { pluriel, t } from '../outils/langue.js'

const RAFRAICHISSEMENT = 1000      // en direct, l'écran suit la salle chaque seconde
const LETTRES = 'ABCDEF'

// Session en direct (« même ordre pour tous ») : toute la classe est sur la même question.
// QUESTION : on répond (une fois) ; CORRECTION : la bonne réponse et ses points ; CLASSEMENT : le top 5.
// Le serveur décide de tout (chrono, fin de la question, passage à la suivante) : la page ne fait que suivre.
export function JeuDirect({ partieId, imageQuiz = null, pause: pauseClasse, surFin, surErreur, surRattrapage }) {
  const [vueClasse, setVue] = useState(null)
  const [rattrapage, setRattrapage] = useState(null)   // arrivé en retard : la question déjà passée qu'il joue
  const [score, setScore] = useState(0)
  const [flash, setFlash] = useState(null)             // rattrapage : « Juste +130 » un instant après chaque réponse
  const [recu, setRecu] = useState(0)               // le moment de la dernière réponse du serveur (pour le chrono)
  const [choix, setChoix] = useState([])
  const [saisie, setSaisie] = useState('')          // réponse courte : le mot tapé
  const [mots, setMots] = useState([])              // texte à trous : un mot par trou
  const [envoye, setEnvoye] = useState(null)        // la question à laquelle on vient de répondre (avant confirmation)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)
  const finir = useEffectEvent(surFin)
  const echouer = useEffectEvent(surErreur)
  const signalerRattrapage = useEffectEvent((r) => surRattrapage?.(r))

  useEffect(() => {
    let vivant = true
    const lire = () => api.get('/sessions/participant/direct')
      .then((r) => {
        if (!vivant) return
        if (r.statut === 'FERMEE') { finir(); return }
        if (r.exclu) { echouer({ code: 'EXCLU' }); return }
        setVue(r.direct)
        setRattrapage(r.rattrapage ?? null)
        setScore(r.score ?? 0)
        signalerRattrapage(Boolean(r.rattrapage))
        setRecu(Date.now())
      })
      .catch((err) => { if (vivant && !echouer(err) && err.statut !== 0) setErreur(err) })   // réseau coupé : le bandeau de reconnexion le dit
    lire()
    const minuteur = setInterval(lire, RAFRAICHISSEMENT)
    return () => { vivant = false; clearInterval(minuteur) }
  }, [])

  // Rattrapage : sa propre question, avec son chrono (ou sans chrono), même pendant une pause de la classe.
  // L'écran est le même que celui d'une question de la classe.
  const vue = rattrapage && vueClasse ? {
    ...vueClasse, phase: 'QUESTION', question: rattrapage.question, rang: rattrapage.rang,
    tempsRestant: rattrapage.tempsRestant ?? 0, temps: rattrapage.temps ?? 0,
    pilote: true, chrono: rattrapage.temps, moi: { score, aRepondu: false, choix: [] },
  } : vueClasse
  const pause = pauseClasse && !rattrapage

  // Une nouvelle question : on efface les choix de la précédente
  const questionId = vue?.question.id
  const [questionConnue, setQuestionConnue] = useState(null)
  if (questionId !== questionConnue) { setQuestionConnue(questionId); setChoix([]); setSaisie(''); setMots([]); setErreur(null) }

  async function repondre(reponseIds, texte) {
    if (envoi || !vue) return
    setEnvoi(true)
    setErreur(null)
    try {
      const corps = vue.question.type === 'TROUS' ? { questionId: vue.question.id, textes: mots }
        : estTapee(vue.question.type)
        ? { questionId: vue.question.id, texte } : { questionId: vue.question.id, reponseIds }
      const r = await api.post(`/parties/${partieId}/reponses`, corps)
      setEnvoye(vue.question.id)
      if (r?.rattrapage) {
        setScore(r.score ?? score)
        setFlash({ cle: Date.now(), correcte: r.correcte, points: r.points })
        setTimeout(() => setFlash(null), 1800)
      }
    } catch (err) {
      if (!surErreur(err) && err.code !== 'QUESTION_FINIE' && err.code !== 'DEJA_REPONDU') setErreur(err)
    } finally {
      setEnvoi(false)
    }
  }

  if (!vue) {
    return (
      <section className="partie">
        <MessageErreur erreur={erreur} />
        <article className="plateau plateau-partie direct-attente"><p>{t('La première question arrive…')}</p></article>
      </section>
    )
  }

  const { phase, question } = vue
  const multiple = question.type === 'QCM_MULTIPLE'
  const courte = estTapee(question.type)
  const numerique = question.type === 'NUMERIQUE'
  const ordre = question.type === 'ORDRE'
  const trous = question.type === 'TROUS'
  const sondage = question.type === 'SONDAGE'
  const mesMots = motsTapes(vue.moi?.texte)
  const ordreActuel = choix.length ? choix : question.reponses.map((r) => r.id)
  const repondu = vue.moi?.aRepondu || envoye === question.id
  const mesChoix = vue.moi?.choix?.length ? vue.moi.choix : choix
  const fin = recu + vue.tempsRestant * 1000

  return (
    <section className="partie">
      <MessageErreur erreur={erreur} />
      {rattrapage && (
        <p className="bandeau-rattrapage" role="status">
          <Icone nom="eclair" taille={18} />
          <span><strong>{t('Rattrapage')}</strong>{' '}{vueClasse
            ? t(': encore {questions} avant de rejoindre la classe (elle est à la question {rang}).', { questions: pluriel(rattrapage.reste, 'question'), rang: vueClasse.rang })
            : t(': encore {questions} avant de rejoindre la classe.', { questions: pluriel(rattrapage.reste, 'question') })}</span>
        </p>
      )}
      {flash && (
        <p key={flash.cle} className={`flash-rattrapage ${flash.correcte === null ? '' : flash.correcte ? 'verdict-juste' : 'verdict-faux'}`} role="status">
          <Icone nom={flash.correcte ? 'juste' : flash.correcte === null ? 'graphique' : 'faux'} taille={18} />
          {flash.correcte ? <>{t('Juste !')}{' '}<strong>+{flash.points}</strong></> : flash.correcte === null ? t('Avis enregistré') : t('Raté')}
        </p>
      )}
      <article className={`plateau plateau-partie direct-plateau direct-${phase.toLowerCase()}${rattrapage ? ' plateau-rattrapage' : ''}`}>
        <div className="plateau-haut">
          <span className="plateau-etape">{t('Question {n} / {total}', { n: vue.rang, total: vue.nombre })}</span>
          <span className="plateau-score">{vue.moi?.score ?? 0} <small>{t('pts')}</small></span>
        </div>
        <div className="plateau-progression" aria-hidden="true">
          {Array.from({ length: vue.nombre }, (_, i) => (
            <i key={i} className={i + 1 < vue.rang ? 'faite' : i + 1 === vue.rang ? 'en-cours-plein' : ''} />
          ))}
        </div>

        {/* Piloté par le professeur : pas de chrono, on attend toute la classe */}
        {phase === 'QUESTION' && !(vue.pilote && vue.chrono === null) && <Chrono fin={fin} total={Math.max(vue.temps, vue.tempsRestant)} />}
        {phase === 'CORRECTION' && <Verdict moi={vue.moi} sondage={sondage} />}

        {phase === 'CLASSEMENT' ? (
          <Classement lignes={vue.classement ?? []} monRang={vue.monRang} score={vue.moi?.score ?? 0} derniere={vue.derniere} />
        ) : (
          <>
            {/* En haut les images (celle de tout le quiz, puis celle de la question), ensuite l'énoncé, puis les réponses */}
            {imageQuiz && <img className="illustration illustration-quiz" src={imageQuiz} alt="" />}
            {question.image && <img className="illustration" src={question.image} alt="" />}
            <h1 className="plateau-question" dir="auto">{trous && phase === 'QUESTION' && !repondu ? t('Complétez le texte') : <TexteMath texte={question.enonce} />}</h1>
            {trous && phase === 'QUESTION' && !repondu && (
              <SaisieTrous key={question.id} enonce={question.enonce} mots={mots} changer={setMots} bloque={envoi || pause} valider={() => repondre([])} />
            )}
            {sondage && phase === 'QUESTION' && !repondu && <p className="consigne">{t('Sondage : pas de bonne réponse, donnez votre avis.')}</p>}
            {question.extraitCode && <pre className="code code-sombre"><code>{question.extraitCode}</code></pre>}
            {phase === 'QUESTION' && multiple && !repondu && <p className="consigne">{t('Plusieurs bonnes réponses : sélectionnez-les toutes, puis validez.')}</p>}

            {courte && phase === 'QUESTION' && !repondu && (
              <SaisieCourte numerique={numerique} valeur={saisie} changer={setSaisie} bloque={envoi || pause} valider={() => repondre([], saisie)} />
            )}
            {courte && phase === 'CORRECTION' && (
              <p className="direct-ma-saisie">{t('Votre réponse :')}{' '}<strong>{vue.moi?.texte ?? t('(aucune)')}</strong></p>
            )}

            {ordre && phase === 'QUESTION' && !repondu && (
              <RangerOrdre key={question.id} elements={question.reponses} ordre={ordreActuel} changer={setChoix}
                bloque={envoi || pause} valider={() => repondre(ordreActuel)} />
            )}
            {ordre && phase === 'CORRECTION' && (
              <p className="direct-ma-saisie">{t('Le bon ordre')}{vue.moi?.choix?.length ? t(' (vert : à la bonne place chez vous)') : ''} :</p>
            )}

            <div className={`plateau-reponses${question.reponses.some((r) => r.image) ? ' reponses-images' : ''}`}>
              {(!ordre || phase === 'CORRECTION') && question.reponses.map((r, i) => {
                const choisie = mesChoix.includes(r.id)
                const etat = trous ? (mesChoix.includes(r.id) ? ' est-juste' : ' est-fausse')
                  : sondage ? (phase === 'CORRECTION' ? (choisie ? ' allumee' : '') : choisie ? ' allumee' : '')
                  : ordre ? (mesChoix[i] === r.id ? ' est-juste' : ' est-fausse')
                  : phase === 'CORRECTION'
                  ? (r.estCorrecte ? ' est-juste' : choisie ? ' est-fausse' : ' est-eteinte')
                  : choisie ? ' allumee' : ''
                return (
                  <button key={r.id} type="button" className={`case-reponse${etat}`}
                    aria-pressed={phase === 'QUESTION' && !ordre && !trous ? choisie : undefined}
                    disabled={phase !== 'QUESTION' || repondu || envoi || pause}
                    onClick={() => (multiple
                      ? setChoix((c) => (c.includes(r.id) ? c.filter((x) => x !== r.id) : [...c, r.id]))
                      : setChoix([r.id]))}>
                    <span className="lettre">{ordre || trous ? i + 1 : sondage ? LETTRES[i] : phase === 'CORRECTION' && r.estCorrecte ? <Icone nom="juste" taille={16} /> : LETTRES[i]}</span>
                    <ImageReponse src={r.image} />
                    {(r.texte || numerique) && <span dir="auto" className="texte-reponse">{numerique ? formaterNombre(r.texte, question.marge) : trous ? variantes(r.texte) : <TexteMath texte={r.texte} />}</span>}
                    {trous && <em className="direct-mon-mot">{t('vous :')}{' '}{mesMots[i] || '…'}</em>}
                    {phase === 'CORRECTION' && !ordre && <span className="choisie-par" title={t('Élèves qui ont choisi cette réponse')}>{r.choisiePar}</span>}
                  </button>
                )
              })}
            </div>

            {phase === 'QUESTION' && !ordre && !courte && !trous && !repondu && (
              <button type="button" className="bouton bouton-pilule bouton-citron bouton-valider" disabled={envoi || pause || choix.length === 0} onClick={() => repondre(choix)}>
                {t('Valider ma réponse')}
              </button>
            )}
            {phase === 'QUESTION' && repondu && rattrapage && (
              <p className="direct-envoye" role="status"><Icone nom="juste" taille={18} />{' '}{t('Réponse enregistrée : la question suivante arrive…')}</p>
            )}
            {phase === 'QUESTION' && repondu && !rattrapage && (
              <p className="direct-envoye" role="status"><Icone nom="juste" taille={18} />{' '}{t('Réponse envoyée.')}{' '}{vue.pilote && vue.chrono === null
                ? t('La correction s’affiche quand toute la classe a répondu ou quand le professeur la montre')
                : t('La correction s’affiche quand le temps est écoulé ou que toute la classe a répondu')} (<bdi dir="ltr">{vue.repondus} / {vue.actifs}</bdi>).</p>
            )}
            {phase === 'CORRECTION' && question.explication && <TexteMath as="p" className="direct-explication" dir="auto" texte={question.explication} />}
          </>
        )}
      </article>
    </section>
  )
}

function Verdict({ moi, sondage }) {
  if (!moi) return null
  if (sondage) return <p className="direct-verdict" role="status"><Icone nom="graphique" taille={20} /> {moi.aRepondu ? t('Merci pour votre avis : voici les réponses de la classe') : t('Voici les réponses de la classe')}</p>
  if (moi.correcte) return <p className="direct-verdict verdict-juste" role="status"><Icone nom="juste" taille={20} />{' '}{t('Bonne réponse !')}{' '}<strong>+{moi.points}</strong></p>
  if (!moi.aRepondu) return <p className="direct-verdict verdict-faux" role="status"><Icone nom="chrono" taille={20} />{' '}{t('Pas de réponse à temps')}</p>
  return <p className="direct-verdict verdict-faux" role="status"><Icone nom="faux" taille={20} />{' '}{t('Raté, ce sera pour la prochaine')}</p>
}

function Classement({ lignes, monRang, score, derniere }) {
  return (
    <div className="direct-classement">
      <h2><Icone nom="trophee" taille={22} /> {derniere ? t('Classement final') : t('Classement')}</h2>
      <ol>
        {lignes.map((l) => (
          <li key={l.rang} className={l.moi ? 'moi' : ''}>
            <span className="rang">{l.rang}</span>
            <Personnage graine={l.avatar} taille={34} nom={l.nom} />
            <strong>{l.nom}{l.moi ? t(' (vous)') : ''}</strong>
            <span className="points">{l.score}</span>
          </li>
        ))}
      </ol>
      {monRang > lignes.length && <p className="direct-mon-rang">{t('Vous êtes à la place {rang} avec {score} points.', { rang: monRang, score })}</p>}
    </div>
  )
}
