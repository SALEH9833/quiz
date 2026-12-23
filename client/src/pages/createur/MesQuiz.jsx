import { useState } from 'react'
import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { BadgeNiveau } from '../../composants/BadgeNiveau.jsx'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { EtatVide } from '../../composants/EtatVide.jsx'

const FILTRES = [
  { valeur: 'TOUS', libelle: 'Tous' },
  { valeur: 'BROUILLON', libelle: 'Brouillons privés' },
  { valeur: 'REFUSE', libelle: 'Retirés' },
  { valeur: 'PUBLIE', libelle: 'Publiés' },
  { valeur: 'ARCHIVE', libelle: 'Archivés' },
]

// BF-C04 : la liste de mes quiz, avec leur statut et le motif d'un retrait
export function MesQuiz() {
  const { donnees, erreur, chargement, recharger } = useApi('/createur/quiz')
  const [filtre, setFiltre] = useState('TOUS')

  return (
    <section>
      <EnTetePage titre="Mes quiz"
        resume="Créez un quiz : il reste un brouillon privé, déjà utilisable en classe. Avec au moins 5 questions, publiez-le quand vous voulez, après une vérification automatique.">
        <Link to="/createur/nouveau" className="bouton bouton-pilule"><Icone nom="plus" taille={16} /> Nouveau quiz</Link>
      </EnTetePage>

      {chargement && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees?.length === 0 && (
        <EtatVide titre="Aucun quiz pour l’instant" texte="Commencez par le titre et la catégorie, vous ajouterez les questions ensuite.">
          <Link to="/createur/nouveau" className="bouton bouton-pilule"><Icone nom="plus" taille={16} /> Créer un quiz</Link>
        </EtatVide>
      )}
      {donnees?.length > 0 && (
        <>
          <div className="barre-outils">
            <Segments libelle="Filtrer par statut" valeur={filtre} changer={setFiltre}
              options={FILTRES.map((f) => ({ ...f, nombre: f.valeur === 'TOUS' ? donnees.length : donnees.filter((q) => q.statut === f.valeur).length }))} />
          </div>
          <ul className="grille-cartes grille-cartes-larges">
            {donnees.filter((q) => filtre === 'TOUS' || q.statut === filtre).map((q) => (
              <li key={q.id} className="carte-element">
                <div className="carte-element-haut">
                  <div className="carte-element-titre">
                    <strong dir="auto">{q.titre}</strong>
                    <small>{q.categorie} · créé le {formaterDateCourte(q.creeLe)}</small>
                  </div>
                  <BadgeStatut statut={q.statut} />
                </div>
                <div className="carte-element-meta">
                  {q.mode === 'EXAMEN' && <span className="badge badge-examen"><Icone nom="examen" taille={13} /> Examen · {pluriel(q.nombreEleves, 'élève')}</span>}
                  {q.mode === 'PRIVE' && <span className="badge statut-brouillon"><Icone nom="cadenas" taille={13} /> Privé</span>}
                  {q.copieDe && <span className="badge statut-publie">Version publique d’un examen</span>}
                  <BadgeNiveau niveau={q.niveau} />
                  <span>{pluriel(q.nombreQuestions, 'question')}</span>
                </div>
                {q.statut === 'REFUSE' && q.motifRefus && (
                  <p className="alerte alerte-erreur"><span><strong>Retiré par l’administration :</strong> {q.motifRefus}</span></p>
                )}
                <div className="carte-actions">
                  <Link to={`/createur/quiz/${q.id}`} className="bouton bouton-petit">
                    {['BROUILLON', 'REFUSE'].includes(q.statut)
                      ? <><Icone nom="modifier" taille={16} /> Modifier</>
                      : <>Ouvrir <Icone nom="fleche" taille={16} /></>}
                  </Link>
                  {q.nombreQuestions > 0 && (
                    <Link to={`/createur/sessions?quiz=${q.id}`} className="bouton bouton-secondaire bouton-petit" title="Lancer en direct">
                      <Icone nom="direct" taille={16} /> En direct
                    </Link>
                  )}
                  {q.mode === 'EXAMEN' && (
                    <Link to={`/createur/examens/${q.id}`} className="bouton bouton-secondaire bouton-petit">
                      <Icone nom="utilisateurs" taille={16} /> Élèves et résultats
                    </Link>
                  )}
                  {q.mode !== 'EXAMEN' && ['PUBLIE', 'ARCHIVE'].includes(q.statut) && (
                    <Link to={`/createur/quiz/${q.id}/statistiques`} className="bouton bouton-secondaire bouton-petit">
                      <Icone nom="rapport" taille={16} /> Rapport
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
