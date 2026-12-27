import { Link, useSearchParams } from 'react-router'
import { parametres } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useRechercheUrl } from '../hooks/useRechercheUrl.js'
import { useTitre } from '../hooks/useTitre.js'
import { CarteCours } from '../composants/CarteCours.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { EnTetePage } from '../composants/EnTetePage.jsx'
import { EtatVide } from '../composants/EtatVide.jsx'
import { Icone } from '../composants/Icone.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Pagination } from '../composants/Pagination.jsx'
import { ListeProfesseurs } from './Professeurs.jsx'
import { suivreSouris } from '../outils/souris.js'
import { NIVEAUX, pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'
import { nomCategorie } from '../outils/categories.js'

const VUES = [
  { cle: 'cours', libelle: t('Cours'), icone: 'guide' },
  { cle: 'domaines', libelle: t('Domaines'), icone: 'liste' },
  { cle: 'modules', libelle: t('Modules'), icone: 'etiquette' },
  { cle: 'profs', libelle: t('Professeurs'), icone: 'examen' },
]

// Chercher un cours : par titre, par module ou par professeur. L'onglet et les filtres vivent dans l'URL,
// donc le retour (bouton du site ou du téléphone) ramène exactement à la même recherche.
export function Cours() {
  useTitre(t('Cours'))
  const [url, setUrl] = useSearchParams()
  const vue = VUES.some((v) => v.cle === url.get('vue')) ? url.get('vue') : 'cours'
  return (
    <section className="page-cours">
      <EnTetePage titre={t('Cours')} resume={t('Les cours écrits par les professeurs, chapitre par chapitre et du plus facile au plus difficile, avec des quiz pour s’entraîner. Cherchez par domaine, par module ou par professeur.')} />
      <div className="filtres-boutons onglets-cours" role="tablist" aria-label={t('Chercher par')}>
        {VUES.map((v) => (
          <button key={v.cle} type="button" role="tab" aria-selected={vue === v.cle} className={`pastille-bouton${vue === v.cle ? ' actif' : ''}`}
            onClick={() => setUrl(v.cle === 'cours' ? {} : { vue: v.cle })}>
            <Icone nom={v.icone} taille={15} /> {v.libelle}
          </button>
        ))}
      </div>
      {vue === 'cours' && <ListeCours />}
      {vue === 'domaines' && <ListeDomaines />}
      {vue === 'modules' && <ListeModules />}
      {vue === 'profs' && <ListeProfesseurs />}
    </section>
  )
}

function ListeCours() {
  const [url, setUrl] = useSearchParams()
  const filtres = { q: url.get('q') ?? '', domaine: url.get('domaine') ?? '', module: url.get('module') ?? '', niveau: url.get('niveau') ?? '', prof: url.get('prof') ?? '', page: Number(url.get('page')) || 1 }
  const liste = useApi(`/cours${parametres({ ...filtres, page: filtres.page > 1 ? filtres.page : '' })}`)
  const modules = useApi('/cours/modules')
  const domaines = useApi('/cours/domaines')
  function changer(modifs) {
    const suivant = { ...filtres, page: '', ...modifs }
    setUrl(new URLSearchParams(Object.entries(suivant).filter(([, v]) => v !== '' && v !== 1)))
  }
  const [saisie, setSaisie] = useRechercheUrl(filtres.q, (q) => changer({ q }))
  const d = liste.donnees
  const filtre = filtres.q || filtres.domaine || filtres.module || filtres.niveau || filtres.prof

  return (
    <>
      <form className="filtres" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="champ">
          <span>{t('Rechercher un cours')}</span>
          <input type="search" placeholder={t('Titre, module, professeur')} value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        </label>
        <label className="champ">
          <span>{t('Domaine')}</span>
          <select value={filtres.domaine} onChange={(e) => changer({ domaine: e.target.value })}>
            <option value="">{t('Tous')}</option>
            {domaines.donnees?.map((d) => <option key={d.id} value={d.id}>{nomCategorie(d.nom)}</option>)}
          </select>
        </label>
        <label className="champ">
          <span>{t('Module')}</span>
          <select value={filtres.module} onChange={(e) => changer({ module: e.target.value })}>
            <option value="">{t('Tous')}</option>
            {filtres.module && !modules.donnees?.some((m) => m.module.toLowerCase() === filtres.module.toLowerCase()) && <option value={filtres.module}>{filtres.module}</option>}
            {modules.donnees?.map((m) => <option key={m.module} value={m.module}>{m.module}</option>)}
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
      {filtres.prof && (
        <p className="filtre-actif">
          {t('Cours de')}{' '}<Link to={`/prof/${filtres.prof}`}>{filtres.prof}</Link>
          <button type="button" className="bouton-lien" onClick={() => changer({ prof: '' })}>{t('Tous les professeurs')}</button>
        </p>
      )}
      {liste.chargement && !d && <Chargement />}
      <MessageErreur erreur={liste.erreur} reessayer={liste.recharger} />
      {d && d.cours.length === 0 && (
        <EtatVide icone="guide" titre={filtre ? t('Aucun cours ne correspond') : t('Pas encore de cours')}
          texte={filtre ? t('Essayez une autre recherche, un autre module ou un autre niveau.') : t('Les professeurs publient bientôt leurs premiers cours.')}>
          {filtre && <button type="button" className="bouton bouton-secondaire" onClick={() => setUrl({})}>{t('Effacer les filtres')}</button>}
        </EtatVide>
      )}
      {d?.cours.length > 0 && (
        <>
          <p className="resultats" aria-live="polite">{pluriel(d.total, 'cours trouvé', 'cours trouvés')}</p>
          <div className="grille" onPointerMove={suivreSouris}>
            {d.cours.map((c, i) => <CarteCours key={c.id} cours={c} rang={i} />)}
          </div>
          <Pagination page={d.page} pages={d.pages} changer={(page) => changer({ page })} />
        </>
      )}
    </>
  )
}

// Les domaines (Programmation, Réseaux…) avec leurs modules : on choisit un domaine, puis un module
function ListeDomaines() {
  const domaines = useApi('/cours/domaines')
  if (domaines.chargement && !domaines.donnees) return <Chargement />
  if (domaines.erreur) return <MessageErreur erreur={domaines.erreur} reessayer={domaines.recharger} />
  if (!domaines.donnees?.length) return <EtatVide icone="liste" titre={t('Pas encore de domaine')} texte={t('Les domaines apparaissent quand les professeurs y rangent leurs cours.')} />
  return (
    <div className="grille-modules grille-domaines" onPointerMove={suivreSouris}>
      {domaines.donnees.map((d) => (
        <div key={d.id} className="carte carte-module carte-domaine carte-dyn">
          <Link to={`/cours?domaine=${d.id}`} className="carte-domaine-titre">
            <span className="icone-tuile"><Icone nom="liste" /></span>
            <strong dir="auto">{nomCategorie(d.nom)}</strong>
            <small>{pluriel(d.cours, 'cours', 'cours')}</small>
          </Link>
          <div className="carte-domaine-modules">
            {d.modules.map((m) => <Link key={m} to={`/cours?domaine=${d.id}&module=${encodeURIComponent(m)}`} className="pastille-bouton" dir="auto">{m}</Link>)}
          </div>
        </div>
      ))}
    </div>
  )
}

function ListeModules() {
  const modules = useApi('/cours/modules')
  if (modules.chargement && !modules.donnees) return <Chargement />
  if (modules.erreur) return <MessageErreur erreur={modules.erreur} reessayer={modules.recharger} />
  if (!modules.donnees?.length) return <EtatVide icone="etiquette" titre={t('Pas encore de module')} texte={t('Les modules apparaissent avec les premiers cours publiés.')} />
  return (
    <div className="grille-modules" onPointerMove={suivreSouris}>
      {modules.donnees.map((m) => (
        <Link key={m.module} to={`/cours?module=${encodeURIComponent(m.module)}`} className="carte carte-module carte-dyn">
          <span className="icone-tuile"><Icone nom="etiquette" /></span>
          <strong dir="auto">{m.module}</strong>
          <small>{pluriel(m.cours, 'cours', 'cours')} · {pluriel(m.profs, 'professeur')}</small>
        </Link>
      ))}
    </div>
  )
}
