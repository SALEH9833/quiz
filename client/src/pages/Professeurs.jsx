import { Link, useSearchParams } from 'react-router'
import { parametres } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useRechercheUrl } from '../hooks/useRechercheUrl.js'
import { Avatar } from '../composants/Avatar.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { EtatVide } from '../composants/EtatVide.jsx'
import { Icone } from '../composants/Icone.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Pagination } from '../composants/Pagination.jsx'
import { pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'

// Les professeurs du site (onglet « Professeurs » de la page Cours) : les plus suivis d'abord,
// une recherche et un filtre par matière, gardés dans l'URL
export function ListeProfesseurs() {
  const [url, setUrl] = useSearchParams()
  const filtres = { vue: 'profs', q: url.get('q') ?? '', matiere: url.get('matiere') ?? '', page: Number(url.get('page')) || 1 }
  const liste = useApi(`/profs${parametres({ q: filtres.q, matiere: filtres.matiere, page: filtres.page > 1 ? filtres.page : '' })}`)
  const matieres = useApi('/profs/matieres')
  function changer(modifs) {
    const suivant = { ...filtres, page: '', ...modifs }
    setUrl(new URLSearchParams(Object.entries(suivant).filter(([, v]) => v !== '' && v !== 1)))
  }
  const [saisie, setSaisie] = useRechercheUrl(filtres.q, (q) => changer({ q }))
  const d = liste.donnees

  return (
    <>
      <form className="filtres filtres-deux" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="champ">
          <span>{t('Rechercher un professeur')}</span>
          <input type="search" placeholder={t('Nom, matière, établissement')} value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        </label>
        <label className="champ">
          <span>{t('Matière')}</span>
          <select value={filtres.matiere} onChange={(e) => changer({ matiere: e.target.value })}>
            <option value="">{t('Toutes')}</option>
            {matieres.donnees?.map((m) => <option key={m.matiere} value={m.matiere}>{m.matiere}</option>)}
          </select>
        </label>
      </form>
      {liste.chargement && !d && <Chargement />}
      <MessageErreur erreur={liste.erreur} reessayer={liste.recharger} />
      {d && d.profs.length === 0 && <EtatVide icone="utilisateurs" titre={t('Aucun professeur trouvé')} texte={t('Essayez une autre recherche ou une autre matière.')} />}
      {d?.profs.length > 0 && (
        <>
          <p className="resultats" aria-live="polite">{pluriel(d.total, 'professeur')}</p>
          <div className="grille-profs">
            {d.profs.map((p) => <CarteProf key={p.pseudo} prof={p} />)}
          </div>
          <Pagination page={d.page} pages={d.pages} changer={(page) => changer({ page })} />
        </>
      )}
    </>
  )
}

export function CarteProf({ prof }) {
  return (
    <article className="carte carte-prof carte-dyn">
      <Avatar utilisateur={prof} grand />
      <div className="carte-prof-texte">
        {prof.raison && <span className="raison-prof">{prof.raison}</span>}
        <h3><Link to={`/prof/${prof.pseudo}`} className="lien-etire">{prof.pseudo}</Link></h3>
        {(prof.matiere || prof.etablissement) && <p className="meta" dir="auto">{[prof.matiere, prof.etablissement].filter(Boolean).join(' · ')}</p>}
        {prof.bio && <p className="carte-prof-bio" dir="auto">{prof.bio}</p>}
        <p className="carte-prof-chiffres">
          <span><Icone nom="utilisateurs" taille={14} /> {pluriel(prof.abonnes, 'abonné')}</span>
          <span><Icone nom="quiz" taille={14} /> {pluriel(prof.quiz, 'quiz', 'quiz')}</span>
          {prof.cours > 0 && <span><Icone nom="guide" taille={14} /> {pluriel(prof.cours, 'cours', 'cours')}</span>}
          {prof.recommandations > 0 && <span><Icone nom="jaime" taille={14} /> {pluriel(prof.recommandations, 'recommandation')}</span>}
        </p>
      </div>
    </article>
  )
}
