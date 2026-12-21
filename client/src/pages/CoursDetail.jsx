import { Link, useParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useTitre } from '../hooks/useTitre.js'
import { Avatar } from '../composants/Avatar.jsx'
import { BadgeNiveau } from '../composants/BadgeNiveau.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { ContenuCours } from '../composants/ContenuCours.jsx'
import { Icone } from '../composants/Icone.jsx'
import { LienRetour } from '../composants/LienRetour.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { sommaire } from '../outils/texteCours.js'
import { formaterDateCourte, pluriel } from '../outils/format.js'

// Un cours : son contenu, son sommaire, son professeur, et les quiz pour s'entraîner
export function CoursDetail() {
  const { id } = useParams()
  const page = useApi(`/cours/${id}`)
  const action = useEnvoi()
  useTitre(page.donnees?.titre ?? 'Cours')
  if (page.chargement && !page.donnees) return <Chargement />
  if (page.erreur) return <><LienRetour to="/cours">Cours</LienRetour><MessageErreur erreur={page.erreur} reessayer={page.recharger} /></>
  const c = page.donnees
  if (!c) return null
  const parties = sommaire(c.contenu)
  const masquer = () => {
    if (!c.masque && !window.confirm('Masquer ce cours pour tout le monde ?')) return
    action.envoyer(() => api.patch(`/admin/cours/${c.id}`, { masque: !c.masque })).then(page.recharger).catch(() => {})
  }

  return (
    <article className="page-un-cours">
      <LienRetour to="/cours">Cours</LienRetour>
      {(!c.publie || c.masque) && (
        <p className="alerte alerte-info" role="status">
          {c.masque ? 'Ce cours est masqué par l’administration : personne d’autre ne le voit.' : 'Brouillon : vous seul voyez ce cours. Publiez-le depuis « Mes cours ».'}
        </p>
      )}
      <header className="entete-cours">
        {c.image && <img src={c.image} alt="" className="entete-cours-image" />}
        <div>
          <p className="sur-titre"><Link to={`/cours?module=${encodeURIComponent(c.module)}`}>{c.module}</Link></p>
          <h1 className="titre-geant titre-moyen" dir="auto">{c.titre}</h1>
          {c.resume && <p className="introduction" dir="auto">{c.resume}</p>}
          <div className="entete-cours-meta">
            <Link to={`/prof/${c.professeur}`} className="auteur-cours">
              <Avatar utilisateur={{ pseudo: c.professeur, avatar: c.avatarProfesseur }} />
              <span><strong>{c.professeur}</strong>{c.matiereProfesseur && <small> · {c.matiereProfesseur}</small>}</span>
            </Link>
            <BadgeNiveau niveau={c.niveau} />
            {c.publieLe && <small className="meta">Publié le {formaterDateCourte(c.publieLe)}</small>}
          </div>
          <div className="entete-cours-actions">
            {c.auteur && <Link to={`/createur/cours/${c.id}`} className="bouton bouton-pilule bouton-secondaire bouton-petit"><Icone nom="modifier" taille={15} /> Modifier</Link>}
            {c.moderation && (
              <button type="button" className="bouton bouton-pilule bouton-danger bouton-petit" disabled={action.envoi} onClick={masquer}>
                <Icone nom={c.masque ? 'surveille' : 'masque'} taille={15} /> {c.masque ? 'Remettre en ligne' : 'Masquer (administration)'}
              </button>
            )}
          </div>
          <MessageErreur erreur={action.erreur} />
        </div>
      </header>

      <div className="cours-grille">
        <div className="feuille cours-texte">
          <ContenuCours texte={c.contenu} />
        </div>
        <aside className="cours-cote">
          {parties.length > 1 && (
            <nav className="carte sommaire-cours" aria-label="Sommaire du cours">
              <h2>Sommaire</h2>
              <ol>{parties.map((p) => <li key={p.id}><a href={`#${p.id}`}>{p.texte}</a></li>)}</ol>
            </nav>
          )}
          {c.quiz.length > 0 && (
            <section className="carte quiz-cours" aria-labelledby="titre-entrainement">
              <h2 id="titre-entrainement">S’entraîner</h2>
              <ul>
                {c.quiz.map((q) => (
                  <li key={q.id}>
                    <Link to={`/quiz/${q.id}`} dir="auto">{q.titre}</Link>
                    <small className="meta">{pluriel(q.nombreQuestions, 'question')}</small>
                    <Link to={`/jouer/${q.id}`} className="bouton bouton-pilule bouton-citron bouton-petit">Jouer</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </article>
  )
}
