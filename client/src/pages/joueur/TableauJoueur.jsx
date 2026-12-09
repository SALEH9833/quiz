import { useState } from 'react'
import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { BarreReussite } from '../../composants/BarreReussite.jsx'
import { BarreTri } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDate, formaterDateCourte, formaterDuree, pluriel } from '../../outils/format.js'
import { trier } from '../../outils/tri.js'

const TRIS = [
  { cle: 'date', libelle: 'Date', valeur: (p) => new Date(p.termineeLe).getTime(), sens: 'desc' },
  { cle: 'score', libelle: 'Score', valeur: (p) => p.score, sens: 'desc' },
  { cle: 'reussite', libelle: 'Réussite', valeur: (p) => (p.nombreQuestions ? p.bonnesReponses / p.nombreQuestions : 0), sens: 'desc' },
  { cle: 'quiz', libelle: 'Quiz', valeur: (p) => p.quiz, sens: 'asc' },
]

// BF-P10 : le tableau de bord du joueur — ses chiffres, puis toutes ses parties en cartes
export function TableauJoueur() {
  const { utilisateur } = useSession()
  const { donnees, erreur, chargement, recharger } = useApi('/comptes/moi/parties')
  const [tri, setTri] = useState({ cle: 'date', sens: 'desc' })
  const parties = donnees ?? []

  const bonnes = parties.reduce((t, p) => t + p.bonnesReponses, 0)
  const questions = parties.reduce((t, p) => t + p.nombreQuestions, 0)
  const chiffres = [
    ['Parties jouées', parties.length],
    ['Meilleur score', parties.reduce((m, p) => Math.max(m, p.score), 0)],
    ['Points cumulés', parties.reduce((t, p) => t + p.score, 0)],
    ['Bonnes réponses', `${questions ? Math.round((bonnes / questions) * 100) : 0} %`],
  ]

  return (
    <>
      <EnTetePage titre={`Bonjour ${utilisateur.pseudo}`} resume={`Membre depuis le ${formaterDate(utilisateur.creeLe)}.`}>
        <Link to="/" className="bouton bouton-pilule bouton-citron"><Icone nom="jouer" taille={16} /> Jouer un quiz</Link>
      </EnTetePage>

      <div className="cartes-chiffres">
        {chiffres.map(([libelle, valeur]) => (
          <div key={libelle} className="carte-chiffre"><span>{libelle}</span><strong>{valeur}</strong></div>
        ))}
      </div>

      <section className="carte">
        <h2 className="titre-carte">Mes parties</h2>
        {chargement && !donnees && <Chargement />}
        <MessageErreur erreur={erreur} reessayer={recharger} />
        {donnees && parties.length === 0 && (
          <EtatVide icone="jouer" titre="Aucune partie terminée" texte="Vos parties apparaîtront ici, avec leur correction.">
            <Link to="/" className="bouton bouton-pilule">Choisir un quiz</Link>
          </EtatVide>
        )}
        {parties.length > 0 && (
          <>
            <BarreTri tris={TRIS} tri={tri} changer={setTri} compte={pluriel(parties.length, 'partie')} />
            <ul className="grille-cartes grille-cartes-larges">
              {trier(parties, TRIS, tri).map((p) => (
                <li key={p.id} className="carte-element">
                  <div className="carte-element-haut">
                    <div className="carte-element-titre">
                      <strong>{p.quiz}</strong>
                      <small>{formaterDateCourte(p.termineeLe)} · {formaterDuree(p.dureeSecondes)}</small>
                    </div>
                    <span className="carte-joueur-score">{p.score}<small>pts</small></span>
                  </div>
                  <BarreReussite bonnes={p.bonnesReponses} total={p.nombreQuestions} />
                  {p.retireeDuClassement && <p className="alerte alerte-info">Retirée du classement par un administrateur.</p>}
                  <div className="carte-actions">
                    <Link to={`/partie/${p.id}/resultat`} className="bouton bouton-petit">Correction</Link>
                    <Link to={`/jouer/${p.quizId}`} className="bouton bouton-secondaire bouton-petit"><Icone nom="rejouer" taille={16} /> Rejouer</Link>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  )
}
