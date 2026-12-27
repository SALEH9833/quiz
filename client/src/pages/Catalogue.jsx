import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { parametres } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useDelai } from '../hooks/useDelai.js'
import { CarteQuiz } from '../composants/CarteQuiz.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Pagination } from '../composants/Pagination.jsx'
import { PresentationAccueil } from '../composants/PresentationAccueil.jsx'
import { Compteur, MotTournant, PlateauDemo } from '../composants/PlateauDemo.jsx'
import { Annonce } from '../composants/Annonce.jsx'
import { ALaUne } from '../composants/AnnonceSite.jsx'
import { SectionAvis } from '../composants/SectionAvis.jsx'
import { ProfsRecommandes } from '../composants/ProfsRecommandes.jsx'
import { suivreSouris } from '../outils/souris.js'
import { NIVEAUX, pluriel } from '../outils/format.js'
import { Link } from 'react-router'
import { Icone } from '../composants/Icone.jsx'
import { t } from '../outils/langue.js'
import { nomCategorie } from '../outils/categories.js'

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

  // Pendant le chargement d'une autre page, on garde la liste affichée : la page ne rétrécit pas d'un coup
  const [affiche, setAffiche] = useState(null)
  if (catalogue.donnees && catalogue.donnees !== affiche) setAffiche(catalogue.donnees)
  const donnees = catalogue.donnees ?? (catalogue.chargement ? affiche : null)

  // Page suivante / précédente : les boutons restent sous le doigt (on ne remonte pas en haut de la page)
  const pagination = useRef(null)
  const position = useRef(null)
  useLayoutEffect(() => {
    if (position.current === null || !catalogue.donnees || !pagination.current) return
    window.scrollBy({ top: pagination.current.getBoundingClientRect().top - position.current, behavior: 'instant' })
    position.current = null
  }, [catalogue.donnees])

  // Change un filtre ; tout changement de filtre ramène à la page 1
  function changer(modifs) {
    const suivant = { ...filtres, page: '', ...modifs }
    setUrl(new URLSearchParams(Object.entries(suivant).filter(([, v]) => v !== '' && v !== 1)))
  }

  return (
    <>
      <Accroche total={catalogue.donnees?.total} />
      <Portes />
      <ALaUne />
    <section className="feuille" id="les-quiz">
      <div className="feuille-entete">
        <h2 className="feuille-titre">{t('Les quiz')}</h2>
        {catalogue.donnees && <span className="feuille-compte">{pluriel(catalogue.donnees.total, 'quiz publié', 'quiz publiés')}</span>}
      </div>

      <form className="filtres" role="search" onSubmit={(e) => e.preventDefault()}>
        <Recherche valeurUrl={filtres.q} changer={(q) => changer({ q })} />

        <label className="champ">
          <span>{t('Catégorie')}</span>
          <select value={filtres.categorie} onChange={(e) => changer({ categorie: e.target.value })}>
            <option value="">{t('Toutes')}</option>
            {categories.donnees?.map((c) => <option key={c.id} value={c.id}>{nomCategorie(c.nom)}</option>)}
          </select>
        </label>

        <label className="champ">
          <span>{t('Niveau')}</span>
          <select value={filtres.niveau} onChange={(e) => changer({ niveau: e.target.value })}>
            <option value="">{t('Tous')}</option>
            {NIVEAUX.map((n) => <option key={n.valeur} value={n.valeur}>{n.libelle}</option>)}
          </select>
        </label>
      </form>

      {catalogue.chargement && !donnees && <Chargement />}
      <MessageErreur erreur={catalogue.erreur} reessayer={catalogue.recharger} />

      {donnees && (
        <>
          <p className="resultats" aria-live="polite">{pluriel(donnees.total, 'quiz trouvé', 'quiz trouvés')}</p>
          {donnees.quiz.length === 0 ? (
            <div className="vide">
              <p>{t('Aucun quiz ne correspond à ces critères.')}</p>
              <button type="button" className="bouton bouton-secondaire" onClick={() => setUrl({})}>
                {t('Effacer les filtres')}
              </button>
            </div>
          ) : (
            <div className={`grille${catalogue.chargement ? ' grille-attente' : ''}`} onPointerMove={suivreSouris} aria-busy={catalogue.chargement}>
              {donnees.quiz.map((q, i) => <CarteQuiz key={q.id} quiz={q} rang={i} />)}
            </div>
          )}
          <div ref={pagination}>
            <Pagination
              page={donnees.page}
              pages={donnees.pages}
              changer={(page) => {
                position.current = pagination.current?.getBoundingClientRect().top ?? null
                changer({ page })
              }}
            />
          </div>
        </>
      )}
    </section>
      <ProfsRecommandes />
      <Annonce maison={false} />
      <PresentationAccueil />
      <SectionAvis />
    </>
  )
}

// Le haut de la page d'accueil : ce qu'est le site, les règles en chiffres, et un jeu qui se joue tout seul
function Accroche({ total }) {
  const totalCours = useApi('/cours').donnees?.total
  return (
    <section className="accroche">
      <div className="accroche-grille">
        <div className="accroche-texte">
          <p className="pastille-nouveau"><span>{t('Nouveau')}</span>{' '}{t('Les cours des professeurs, avec leurs quiz pour s’entraîner')}</p>
          <h1 className="titre-geant">{t('Apprendre, s’entraîner et se tester')}{' '}<MotTournant mots={[t('en jouant'), t('en classe'), t('à son rythme'), t('en direct')]} /></h1>
          <p className="introduction">
            {t('Programmation, web, mathématiques et cybersécurité. Suivez un cours, vérifiez ce que vous avez compris avec un quiz, puis mesurez votre niveau face aux autres. Professeurs : publiez vos cours et faites jouer toute votre classe en direct.')}
          </p>
          <dl className="faits">
            <div><dt>{t('Quiz publiés')}</dt><dd><Compteur valeur={total} /></dd></div>
            <div><dt>{t('Cours publiés')}</dt><dd><Compteur valeur={totalCours} /></dd></div>
            <div><dt>{t('Bonne réponse')}</dt><dd>{t('100 points')}</dd></div>
            <div><dt>{t('Bonus de rapidité')}</dt><dd>{t('jusqu’à 50 points')}</dd></div>
            <div><dt>{t('Sans compte')}</dt><dd>{t('possible, hors classement')}</dd></div>
          </dl>
        </div>
        <PlateauDemo />
      </div>
    </section>
  )
}

// Juste sous l'accroche : « que voulez-vous faire ? ». Le site n'est pas qu'une liste de quiz.
const PORTES = [
  { vers: '/#les-quiz', icone: 'trophee', titre: t('Tester mon niveau'), texte: t('Un quiz chronométré, un score, et votre place au classement.') },
  { vers: '/cours', icone: 'guide', titre: t('Apprendre avec un cours'), texte: t('Des cours écrits par des professeurs, avec des quiz pour vérifier ce que vous avez compris.') },
  { vers: '/rejoindre', icone: 'direct', titre: t('Rejoindre ma classe'), texte: t('Votre professeur vous donne un code : entrez-le, et c’est parti.') },
  { vers: '/devenir-professeur', icone: 'examen', titre: t('Je suis professeur'), texte: t('Créez vos quiz et vos cours, faites des examens surveillés, suivez vos élèves.') },
]

function Portes() {
  return (
    <section className="portes" aria-labelledby="titre-portes">
      <h2 id="titre-portes" className="portes-titre">{t('Que voulez-vous faire ?')}</h2>
      <div className="portes-grille">
        {PORTES.map((p) => (
          <Link key={p.vers} to={p.vers} className="porte">
            <span className="porte-icone"><Icone nom={p.icone} taille={22} /></span>
            <strong>{p.titre}</strong>
            <span>{p.texte}</span>
            <span className="porte-fleche" aria-hidden="true"><Icone nom="fleche" taille={16} /></span>
          </Link>
        ))}
      </div>
    </section>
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
      <span>{t('Rechercher')}</span>
      <input
        type="search"
        value={texte}
        maxLength={100}
        placeholder={t('Titre du quiz…')}
        onChange={(e) => setTexte(e.target.value)}
      />
    </label>
  )
}
