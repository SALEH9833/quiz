import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { parametres } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useDelai } from '../hooks/useDelai.js'
import { CarteQuiz } from '../composants/CarteQuiz.jsx'
import { Ampoule, BulleQuestion, Buzzer, Confettis, Medaille, Podium } from '../composants/Decor.jsx'
import { Icone } from '../composants/Icone.jsx'
import { Link } from 'react-router'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Pagination } from '../composants/Pagination.jsx'
import { NIVEAUX, pluriel } from '../outils/format.js'

// BF-P01, BF-P02 : les filtres vivent dans l'URL (?categorie=…&niveau=…&q=…&page=…)
// → on peut partager un lien filtré, et le bouton « Retour » du navigateur fonctionne.
export function Catalogue() {
  const [url, setUrl] = useSearchParams()
  const filtres = {
    categorie: url.get('categorie') ?? '',
    niveau: url.get('niveau') ?? '',
    q: url.get('q') ?? '',
    page: Number(url.get('page')) || 1,
  }

  const categories = useApi('/categories')
  const catalogue = useApi(`/quiz${parametres({ ...filtres, page: filtres.page > 1 ? filtres.page : '' })}`)

  // Change un filtre ; tout changement de filtre ramène à la page 1
  function changer(modifs) {
    const suivant = { ...filtres, page: '', ...modifs }
    setUrl(new URLSearchParams(Object.entries(suivant).filter(([, v]) => v !== '' && v !== 1)))
  }

  return (
    <>
      <Accroche total={catalogue.donnees?.total} />
    <section className="feuille" id="les-quiz">
      <div className="feuille-entete">
        <h2 className="titre-serif feuille-titre">Les quiz</h2>
        {catalogue.donnees && <span className="feuille-compte">{pluriel(catalogue.donnees.total, 'quiz publié', 'quiz publiés')}</span>}
      </div>

      <form className="filtres" role="search" onSubmit={(e) => e.preventDefault()}>
        <Recherche valeurUrl={filtres.q} changer={(q) => changer({ q })} />

        <label className="champ">
          <span>Catégorie</span>
          <select value={filtres.categorie} onChange={(e) => changer({ categorie: e.target.value })}>
            <option value="">Toutes</option>
            {categories.donnees?.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
        </label>

        <label className="champ">
          <span>Niveau</span>
          <select value={filtres.niveau} onChange={(e) => changer({ niveau: e.target.value })}>
            <option value="">Tous</option>
            {NIVEAUX.map((n) => <option key={n.valeur} value={n.valeur}>{n.libelle}</option>)}
          </select>
        </label>
      </form>

      {catalogue.chargement && <Chargement />}
      <MessageErreur erreur={catalogue.erreur} reessayer={catalogue.recharger} />

      {catalogue.donnees && (
        <>
          <p className="resultats" aria-live="polite">{pluriel(catalogue.donnees.total, 'quiz trouvé', 'quiz trouvés')}</p>
          {catalogue.donnees.quiz.length === 0 ? (
            <div className="vide">
              <p>Aucun quiz ne correspond à ces critères.</p>
              <button type="button" className="bouton bouton-secondaire" onClick={() => setUrl({})}>
                Effacer les filtres
              </button>
            </div>
          ) : (
            <div className="grille">
              {catalogue.donnees.quiz.map((q) => <CarteQuiz key={q.id} quiz={q} />)}
            </div>
          )}
          <Pagination
            page={catalogue.donnees.page}
            pages={catalogue.donnees.pages}
            changer={(page) => {
              changer({ page })
              window.scrollTo({ top: 0 })
            }}
          />
        </>
      )}
    </section>
    </>
  )
}

// L'accroche de la page d'accueil : grand titre, chiffres clés et un écran de jeu illustré
function Accroche({ total }) {
  return (
    <section className="accroche">
      <h1 className="titre-geant">À vous<br />de jouer.</h1>
      <BulleQuestion style={{ top: '30px', left: '560px', transform: 'rotate(10deg)' }} />
      <BulleQuestion texte="!" couleur="var(--citron)" style={{ top: '150px', left: '690px', transform: 'rotate(-8deg) scale(.8)' }} />
      <Podium style={{ top: '10px', right: '0' }} />

      <div className="accroche-grille">
        <div className="accroche-texte">
          <p className="introduction">
            Des quiz chronométrés sur la programmation, le web, les maths et la cybersécurité.
            Répondez juste, répondez vite : <span className="surligne">chaque seconde gagnée rapporte des points</span>.
          </p>
          <dl className="faits">
            <div><dt>Quiz publiés</dt><dd>{total ?? '…'}</dd></div>
            <div><dt>Bonne réponse</dt><dd>100 points</dd></div>
            <div><dt>Bonus rapidité</dt><dd>jusqu’à +50</dd></div>
            <div><dt>Sans compte</dt><dd>les invités jouent</dd></div>
          </dl>
          <a href="#les-quiz" className="lien-fort">Choisir un quiz</a>
        </div>

        <div className="plateau-zone">
          <Confettis style={{ top: '-58px', left: '40px' }} />
          <PlateauJeu />
        </div>

        <div className="accroche-objets" aria-hidden="true">
          <Ampoule style={{ top: '0', left: '20px', transform: 'rotate(-12deg)' }} />
          <Medaille style={{ top: '40px', right: '10px', transform: 'rotate(12deg)' }} />
          <Buzzer style={{ top: '230px', right: '-10px' }} />
        </div>
      </div>
    </section>
  )
}

// Un écran de jeu « en direct » : question, cases A B C D, chrono et score
function PlateauJeu() {
  const reponses = [['A', '"null"'], ['B', '"object"'], ['C', '"undefined"'], ['D', '"number"']]
  return (
    <div className="plateau" aria-hidden="true">
      <div className="plateau-haut">
        <span className="plateau-etape">Question 2 / 5</span>
        <span className="plateau-chrono"><Icone nom="chrono" taille={16} /> 12 s</span>
        <span className="plateau-score">242 <small>pts</small></span>
      </div>
      <div className="plateau-progression"><i className="faite" /><i className="en-cours" /><i /><i /><i /></div>
      <p className="plateau-categorie">JavaScript</p>
      <p className="plateau-question">Que vaut <code>typeof null</code> ?</p>
      <div className="plateau-reponses">
        {reponses.map(([lettre, texte]) => (
          <div key={lettre} className={`case-reponse${lettre === 'B' ? ' allumee' : ''}`}>
            <span className="lettre">{lettre}</span>{texte}
            {lettre === 'B' && <span className="gain">+142</span>}
          </div>
        ))}
      </div>
      <div className="plateau-actions">
        <a href="#les-quiz" className="bouton bouton-pilule bouton-citron">Jouer maintenant <Icone nom="fleche" taille={16} /></a>
        <Link to="/classement" className="bouton bouton-pilule bouton-transparent"><Icone nom="trophee" taille={16} /> Classements</Link>
      </div>
    </div>
  )
}

// Le champ garde ce qu'on tape ; l'URL n'est mise à jour qu'après 300 ms sans frappe
function Recherche({ valeurUrl, changer }) {
  const [texte, setTexte] = useState(valeurUrl)
  const [urlPrecedente, setUrlPrecedente] = useState(valeurUrl)
  const texteStable = useDelai(texte, 300)

  // L'URL a changé sans nous (bouton Retour, « Effacer les filtres ») : on suit
  if (valeurUrl !== urlPrecedente) {
    setUrlPrecedente(valeurUrl)
    setTexte(valeurUrl)
  }

  useEffect(() => {
    if (texteStable.trim() !== valeurUrl) changer(texteStable.trim())
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement quand la frappe est terminée
  }, [texteStable])

  return (
    <label className="champ champ-large">
      <span>Rechercher</span>
      <input
        type="search"
        value={texte}
        maxLength={100}
        placeholder="Titre du quiz…"
        onChange={(e) => setTexte(e.target.value)}
      />
    </label>
  )
}
