import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'
import { nomCategorie } from '../outils/categories.js'

// L'écran de jeu de l'accroche, animé : les questions défilent, le chrono descend, la bonne réponse
// s'allume et le score monte. Purement décoratif (aria-hidden) ; immobile si le système demande moins de mouvements.
const QUESTIONS = [
  { categorie: 'JavaScript', texte: <>{t('Que vaut')}{' '}<code>typeof null</code> ?</>, reponses: ['"null"', '"object"', '"undefined"', '"number"'], bonne: 1 },
  { categorie: 'Cybersécurité', texte: <>{t('Quelle défense bloque l’injection SQL ?')}</>, reponses: [t('Le HTTPS'), t('Requêtes paramétrées'), t('Un pare-feu'), t('Cacher les erreurs')], bonne: 1 },
  { categorie: 'Mathématiques', texte: <>{t('Combien vaut')}{' '}<code>2⁸</code> ?</>, reponses: ['128', '512', '256', '64'], bonne: 2 },
  { categorie: 'Web', texte: <>{t('Quelle balise crée un lien ?')}</>, reponses: ['<link>', '<a>', '<href>', '<url>'], bonne: 1 },
]
const DUREE = 20          // secondes affichées par question
const PAS = 120           // ms entre deux images de l'animation

export function PlateauDemo() {
  const immobile = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [tx, setT] = useState(0)                 // le temps de l'animation, en pas
  useEffect(() => {
    if (immobile) return
    const id = setInterval(() => setT((x) => x + 1), PAS)
    return () => clearInterval(id)
  }, [immobile])

  const parQuestion = 42                          // ~5 s par question
  const rang = Math.floor(tx / parQuestion) % QUESTIONS.length
  const phase = tx % parQuestion                   // 0..41
  const q = QUESTIONS[rang]
  const devoile = immobile || phase >= 24         // la réponse s'allume après ~3 s
  const restant = Math.max(0, DUREE - Math.floor(phase / 3))
  const gain = 100 + Math.round((50 * (DUREE - 9)) / DUREE)
  const tours = Math.floor(tx / parQuestion)
  const score = 142 + tours * gain + (devoile && !immobile ? gain : 0)

  return (
    <div className="plateau plateau-demo" aria-hidden="true">
      <div className="plateau-haut">
        <span className="plateau-etape">{t('Question {n} / {total}', { n: rang + 1, total: QUESTIONS.length })}</span>
        <span className={`plateau-chrono${restant <= 5 && !devoile ? ' urgent' : ''}`}><Icone nom="chrono" taille={16} /> {devoile ? '✓' : `${restant} s`}</span>
        <span className="plateau-score" key={score}>{score} <small>{t('pts')}</small></span>
      </div>
      <div className="plateau-progression">
        {QUESTIONS.map((_, i) => <i key={i} className={i < rang ? 'faite' : i === rang ? 'en-cours-anime' : ''} style={i === rang ? { '--avance': `${Math.min(100, (phase / 24) * 100)}%` } : undefined} />)}
      </div>
      <div className="plateau-demo-question" key={rang}>
        <p className="plateau-categorie">{nomCategorie(q.categorie)}</p>
        <p className="plateau-question">{q.texte}</p>
        <div className="plateau-reponses">
          {q.reponses.map((texte, i) => (
            <div key={texte} className={`case-reponse${devoile && i === q.bonne ? ' allumee' : ''}${devoile && i !== q.bonne ? ' eteinte' : ''}`}>
              <span className="lettre">{'ABCD'[i]}</span>{texte}
              {devoile && i === q.bonne && <span className="gain">+{gain}</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="plateau-actions">
        <a href="#les-quiz" className="bouton bouton-pilule bouton-citron bouton-fleche">{t('Jouer maintenant')}{' '}<Icone nom="fleche" taille={16} /></a>
        <Link to="/rejoindre" className="bouton bouton-pilule bouton-transparent"><Icone nom="direct" taille={16} />{' '}{t('Rejoindre une classe')}</Link>
      </div>
    </div>
  )
}

// Un mot qui change toutes les 2,5 s, en glissant
export function MotTournant({ mots }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setI((x) => (x + 1) % mots.length), 2500)
    return () => clearInterval(id)
  }, [mots.length])
  return <span className="mot-tournant"><span key={i}>{mots[i]}</span></span>
}

// Un nombre qui compte jusqu'à sa valeur quand il apparaît
export function Compteur({ valeur }) {
  const [affiche, setAffiche] = useState(0)
  useEffect(() => {
    if (typeof valeur !== 'number') return
    const debut = performance.now()
    let id
    const pas = (now) => {
      const p = Math.min(1, (now - debut) / 900)
      setAffiche(Math.round(valeur * (1 - (1 - p) ** 3)))
      if (p < 1) id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(id)
  }, [valeur])
  return typeof valeur === 'number' ? affiche : '…'
}
