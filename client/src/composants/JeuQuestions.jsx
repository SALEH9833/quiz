import { useEffect, useEffectEvent, useState } from 'react'
import { api } from '../api.js'
import { Chrono } from './Chrono.jsx'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { estTapee } from '../outils/statuts.js'
import { RangerOrdre } from './RangerOrdre.jsx'
import { SaisieTrous } from './SaisieTrous.jsx'
import { ImageReponse, TexteMath } from './TexteMath.jsx'
import { t } from '../outils/langue.js'

// Le plateau de jeu : une question, son chrono, ses réponses. Sert au quiz ET à l'examen.
// Jamais de correction pendant la partie (un voisin pourrait lire l'écran) : elle est sur la page de résultat.
// examen = true : pas de score non plus (le serveur n'envoie rien), et pas de correction à la fin.
// surFin(reponse) : la dernière réponse est envoyée ; surErreur(err) : renvoie true si l'appelant s'en charge.
// recalage (sessions) : { position, fin, tempsRestant, cle } reçu du serveur toutes les 3 s : le professeur a pu
// ajouter du temps, ou le téléphone s'est mis en veille : on recale le chrono sur le serveur.
// pause (sessions) : le professeur a arrêté le chrono : rien ne part tout seul, les réponses attendent
// sansCorrection (session « chacun à son rythme, sans correction ») : comme examen, sans le badge « Surveillé »
// Une réponse n'est jamais envoyée au premier clic : l'élève choisit (il peut changer d'avis), puis valide.
export function JeuQuestions({ partieId, depart, resynchroniser, surFin, surErreur, examen = false, sansCorrection = false, surveille = examen && !sansCorrection, recalage = null, pause = false }) {
  const { quiz } = depart
  const [question, setQuestion] = useState(depart.question)
  // Le chrono : le moment où le temps est écoulé (d'après le serveur), quand on l'a fixé, et la durée
  // de la question (plus longue si le professeur a ajouté du temps : c'est la longueur de la barre)
  // Chaque question a son propre temps (temps) : c'est la longueur de la barre
  const [chrono, setChrono] = useState(() => nouveauChrono(depart.tempsRestant, depart.question?.temps))
  function nouveauChrono(tempsRestant, temps = tempsRestant) {
    return { fin: Date.now() + tempsRestant * 1000, le: Date.now(), duree: Math.max(temps, tempsRestant) }
  }
  // Un recalage plus récent, pour la même question, et vraiment différent : le serveur a raison
  const recale = recalage && recalage.position === question.position && recalage.cle > chrono.le
    && Math.abs(recalage.fin - chrono.fin) > 1500
  const fin = recale ? recalage.fin : chrono.fin
  const duree = recale ? Math.max(chrono.duree, recalage.tempsRestant) : chrono.duree
  const [reseau, setReseau] = useState(false)          // connexion perdue : on réessaie tout seul
  const [score, setScore] = useState(depart.score ?? 0)
  const [choix, setChoix] = useState([])               // réponses choisies (une seule, ou plusieurs en QCM multiple)
  const [saisie, setSaisie] = useState('')             // le mot tapé (réponse courte)
  const [mots, setMots] = useState([])                 // un mot par trou (texte à trous)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)

  // Réponse courte : on envoie le mot tapé ; sinon, les réponses choisies
  async function repondre(reponseIds, texte) {
    if (envoi) return
    setEnvoi(true)
    setErreur(null)
    try {
      const corps = question.type === 'TROUS' ? { questionId: question.id, textes: mots } : estTapee(question.type) ? { questionId: question.id, texte: texte ?? '' } : { questionId: question.id, reponseIds }
      const r = await envoyerAvecReprise(corps)
      if (r.terminee) {
        surFin(r)
        return
      }
      // Le chrono de la question suivante tourne déjà côté serveur : on l'affiche tout de suite
      if (!examen) setScore(r.score)
      setQuestion(r.questionSuivante)
      setChrono(nouveauChrono(r.tempsRestant, r.questionSuivante?.temps))
      setChoix([])
      setSaisie('')
      setMots([])
    } catch (err) {
      if (surErreur?.(err)) return
      // 409 « pas la question en cours » : un autre onglet a avancé, ou la réponse est arrivée
      // pendant une coupure réseau → on se recale sur le serveur
      if (err.statut === 409) (resynchroniser ?? seRecaler)()
      else setErreur(err)
    } finally {
      setEnvoi(false)
    }
  }

  // Réseau coupé (Wi-Fi qui saute, téléphone en veille) : on renvoie la réponse jusqu'à 5 fois
  async function envoyerAvecReprise(corps) {
    for (let essai = 0; ; essai++) {
      try {
        const r = await api.post(`/parties/${partieId}/reponses`, corps)
        setReseau(false)
        return r
      } catch (err) {
        if (err.statut !== 0 || essai >= 4) { setReseau(false); throw err }
        setReseau(true)
        await new Promise((ok) => { setTimeout(ok, 1500) })
      }
    }
  }

  // Se recaler sur le serveur : la question en cours, le temps qui reste, le score
  async function seRecaler() {
    try {
      const e = await api.get(`/parties/${partieId}`)
      if (e.terminee) { surFin(e); return }
      if (!examen) setScore(e.score)
      setQuestion(e.question)
      setChrono(nouveauChrono(e.tempsRestant, e.question?.temps))
      setChoix([])
      setSaisie('')
      setMots([])
    } catch (err) {
      if (!surErreur?.(err)) setErreur(err)
    }
  }

  // Temps écoulé : on envoie ce qui est coché (le serveur appliquera RG-12)
  // Remettre dans l'ordre : l'ordre affiché compte, même si l'élève n'a rien déplacé
  const tempsEcoule = useEffectEvent(() => repondre(question.type === 'ORDRE' ? ordreActuel : choix, saisie))
  useEffect(() => {
    if (pause) return undefined
    const minuteur = setTimeout(tempsEcoule, Math.max(0, fin - Date.now()))
    return () => clearTimeout(minuteur)
  }, [fin, pause])

  const multiple = question.type === 'QCM_MULTIPLE'
  const courte = estTapee(question.type)
  const ordre = question.type === 'ORDRE'
  const trous = question.type === 'TROUS'
  const ordreActuel = choix.length ? choix : question.reponses.map((r) => r.id)
  const aChoisir = !ordre && !courte && !trous           // QCM, vrai/faux, sondage : choisir puis valider
  function basculer(id) {
    if (!multiple) { setChoix([id]); return }            // choix unique : un autre clic remplace le choix
    setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  }

  return (
    <section className="partie">
      <MessageErreur erreur={erreur} />
      {reseau && <p className="alerte alerte-info" role="status">{t('Connexion perdue : votre réponse sera renvoyée dès que le réseau revient…')}</p>}

      <article className="plateau plateau-partie">
        <div className="plateau-haut">
          <span className="plateau-etape">{quiz.titre} · {t('Question {n} / {total}', { n: question.position, total: question.nombreQuestions })}</span>
          {surveille
            ? <span className="plateau-score plateau-surveille"><Icone nom="surveille" taille={14} />{' '}{t('Surveillé')}</span>
            : examen || sansCorrection ? null
            : <span className="plateau-score">{score} <small>{t('pts')}</small></span>}
        </div>
        <div className="plateau-progression" aria-hidden="true">
          {Array.from({ length: question.nombreQuestions }, (_, i) => (
            <i key={i} className={i + 1 < question.position ? 'faite' : i + 1 === question.position ? 'en-cours-plein' : ''} />
          ))}
        </div>
        <Chrono fin={fin} total={duree} />

        {/* En haut les images (celle de tout le quiz, puis celle de la question), ensuite l'énoncé, puis les réponses */}
        {quiz.image && <img className="illustration illustration-quiz" src={quiz.image} alt="" />}
        {question.image && <img className="illustration" src={question.image} alt="" />}
        <h1 className="plateau-question" dir="auto">{trous ? t('Complétez le texte') : <TexteMath texte={question.enonce} />}</h1>
        {question.extraitCode && <pre className="code code-sombre"><code>{question.extraitCode}</code></pre>}
        {multiple && <p className="consigne">{t('Plusieurs bonnes réponses : sélectionnez-les toutes, puis validez.')}</p>}
        {question.type === 'SONDAGE' && <p className="consigne">{t('Sondage : pas de bonne réponse, donnez votre avis (hors score).')}</p>}
        {trous && (
          <SaisieTrous key={question.id} enonce={question.enonce} mots={mots} changer={setMots} bloque={envoi || pause} valider={() => repondre([])} />
        )}

        {courte && (
          <SaisieCourte key={question.id} numerique={question.type === 'NUMERIQUE'} valeur={saisie} changer={setSaisie} bloque={envoi || pause} valider={() => repondre([], saisie)} />
        )}

        {ordre && (
          <RangerOrdre key={question.id} elements={question.reponses} ordre={ordreActuel} changer={setChoix}
            bloque={envoi || pause} valider={() => repondre(ordreActuel)} />
        )}

        <div className={`plateau-reponses${question.reponses.some((r) => r.image) ? ' reponses-images' : ''}`}>
          {!ordre && question.reponses.map((r, i) => {
            const cochee = choix.includes(r.id)
            return (
              <button
                key={r.id}
                type="button"
                className={`case-reponse${cochee ? ' allumee' : ''}`}
                aria-pressed={cochee}
                disabled={envoi || pause}
                onClick={() => basculer(r.id)}
              >
                <span className="lettre">{cochee ? <Icone nom="juste" taille={16} /> : 'ABCDEF'[i]}</span>
                <ImageReponse src={r.image} />
                {r.texte && <TexteMath dir="auto" className="texte-reponse" texte={r.texte} />}
              </button>
            )
          })}
        </div>

        {aChoisir && (
          <button type="button" className="bouton bouton-pilule bouton-citron bouton-valider" disabled={envoi || pause || choix.length === 0} onClick={() => repondre(choix)}>
            {t('Valider ma réponse')}
          </button>
        )}
      </article>
    </section>
  )
}

// Réponse courte ou numérique : un champ, Entrée ou « Valider » pour envoyer
export function SaisieCourte({ valeur, changer, bloque, valider, numerique = false }) {
  return (
    <form className="saisie-courte" onSubmit={(e) => { e.preventDefault(); if (valeur.trim()) valider() }}>
      <label className="visuellement-cache" htmlFor="reponse-courte">{t('Votre réponse')}</label>
      <input id="reponse-courte" type="text" dir="auto" value={valeur} maxLength={numerique ? 30 : 100} autoFocus autoComplete="off"
        autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode={numerique ? 'decimal' : undefined}
        placeholder={numerique ? t('Tapez un nombre…') : t('Tapez votre réponse…')}
        disabled={bloque} onChange={(e) => changer(e.target.value)} />
      <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={bloque || !valeur.trim()}>{t('Valider')}</button>
    </form>
  )
}
