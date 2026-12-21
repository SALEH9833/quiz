import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { parametres } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useTitre } from '../hooks/useTitre.js'
import { Avatar } from '../composants/Avatar.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { EnTetePage } from '../composants/EnTetePage.jsx'
import { EtatVide } from '../composants/EtatVide.jsx'
import { Icone } from '../composants/Icone.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Pagination } from '../composants/Pagination.jsx'
import { pluriel } from '../outils/format.js'

// Les professeurs du site : les plus suivis d'abord, une recherche et un filtre par matière (dans l'URL)
export function Professeurs() {
  useTitre('Professeurs')
  const [url, setUrl] = useSearchParams()
  const filtres = { q: url.get('q') ?? '', matiere: url.get('matiere') ?? '', page: Number(url.get('page')) || 1 }
  const liste = useApi(`/profs${parametres({ ...filtres, page: filtres.page > 1 ? filtres.page : '' })}`)
  const matieres = useApi('/profs/matieres')
  // La saisie suit l'URL (bouton Retour du navigateur) ; on cherche 350 ms après la dernière touche
  const [saisie, setSaisie] = useState(filtres.q)
  const [qVu, setQVu] = useState(filtres.q)
  if (qVu !== filtres.q) { setQVu(filtres.q); setSaisie(filtres.q) }
  useEffect(() => {
    if (saisie.trim() === filtres.q) return
    const t = setTimeout(() => changer({ q: saisie.trim() }), 350)
    return () => clearTimeout(t)
  })
  function changer(modifs) {
    const suivant = { ...filtres, page: '', ...modifs }
    setUrl(new URLSearchParams(Object.entries(suivant).filter(([, v]) => v !== '' && v !== 1)))
  }
  const d = liste.donnees

  return (
    <section className="page-professeurs">
      <EnTetePage titre="Professeurs" resume="Suivez vos professeurs : leurs nouveaux quiz arrivent dans votre espace, et par e-mail si vous le voulez." />
      <form className="filtres" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="champ">
          <span>Rechercher</span>
          <input type="search" placeholder="Nom, matière, établissement" value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        </label>
        <label className="champ">
          <span>Matière</span>
          <select value={filtres.matiere} onChange={(e) => changer({ matiere: e.target.value })}>
            <option value="">Toutes</option>
            {matieres.donnees?.map((m) => <option key={m.matiere} value={m.matiere}>{m.matiere}</option>)}
          </select>
        </label>
      </form>
      {liste.chargement && !d && <Chargement />}
      <MessageErreur erreur={liste.erreur} reessayer={liste.recharger} />
      {d && d.profs.length === 0 && <EtatVide icone="utilisateurs" titre="Aucun professeur trouvé" texte="Essayez une autre recherche ou une autre matière." />}
      {d?.profs.length > 0 && (
        <>
          <div className="grille-profs">
            {d.profs.map((p) => <CarteProf key={p.pseudo} prof={p} />)}
          </div>
          <Pagination page={d.page} pages={d.pages} changer={(page) => changer({ page })} />
        </>
      )}
    </section>
  )
}

export function CarteProf({ prof }) {
  return (
    <article className="carte carte-prof carte-dyn">
      <Avatar utilisateur={prof} grand />
      <div className="carte-prof-texte">
        <h3><Link to={`/prof/${prof.pseudo}`} className="lien-etire">{prof.pseudo}</Link></h3>
        {(prof.matiere || prof.etablissement) && <p className="meta" dir="auto">{[prof.matiere, prof.etablissement].filter(Boolean).join(' · ')}</p>}
        {prof.bio && <p className="carte-prof-bio" dir="auto">{prof.bio}</p>}
        <p className="carte-prof-chiffres">
          <span><Icone nom="utilisateurs" taille={14} /> {pluriel(prof.abonnes, 'abonné')}</span>
          <span><Icone nom="quiz" taille={14} /> {pluriel(prof.quiz, 'quiz', 'quiz')}</span>
        </p>
      </div>
    </article>
  )
}
