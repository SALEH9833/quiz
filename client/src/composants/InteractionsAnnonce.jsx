import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'

const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const ROLES = { CREATEUR: 'Professeur', ADMIN: 'Équipe' }

// Sous une annonce : j'aime, je n'aime pas, et les commentaires (ouverts au clic)
export function InteractionsAnnonce({ annonceId, compteurs }) {
  const { utilisateur } = useSession()
  const action = useEnvoi()
  const [etat, setEtat] = useState(null)              // détail chargé (après un clic) : compteurs + commentaires
  const [ouvert, setOuvert] = useState(false)
  const [texte, setTexte] = useState('')
  const vu = etat ?? { jaime: compteurs?.jaime ?? 0, jaimePas: compteurs?.jaimePas ?? 0, maReaction: compteurs?.maReaction ?? 0 }
  const nombreCommentaires = etat ? etat.commentaires.length : compteurs?.commentaires ?? 0

  const reagir = (valeur) => action.envoyer(() => api.put(`/annonces/${annonceId}/reaction`, { valeur: vu.maReaction === valeur ? 0 : valeur }))
    .then(setEtat).catch(() => {})
  function basculer() {
    const suivant = !ouvert
    setOuvert(suivant)
    if (suivant && !etat) action.envoyer(() => api.get(`/annonces/${annonceId}/interactions`)).then(setEtat).catch(() => {})
  }
  function commenter(e) {
    e.preventDefault()
    action.envoyer(() => api.post(`/annonces/${annonceId}/commentaires`, { texte })).then((r) => { setEtat(r); setTexte('') }).catch(() => {})
  }
  const effacer = (c) => {
    if (!window.confirm('Effacer ce commentaire ?')) return
    action.envoyer(() => api.supprimer(`/annonces/${annonceId}/commentaires/${c.id}`))
      .then(() => api.get(`/annonces/${annonceId}/interactions`)).then(setEtat).catch(() => {})
  }

  return (
    <div className="interactions-annonce">
      <div className="barre-reactions">
        <BoutonReaction connecte={Boolean(utilisateur)} actif={vu.maReaction === 1} occupe={action.envoi} reagir={() => reagir(1)}
          icone="jaime" libelle="J’aime" nombre={vu.jaime} />
        <BoutonReaction connecte={Boolean(utilisateur)} actif={vu.maReaction === -1} occupe={action.envoi} reagir={() => reagir(-1)}
          icone="jaimePas" libelle="Je n’aime pas" nombre={vu.jaimePas} />
        <button type="button" className={`bouton-reaction${ouvert ? ' actif' : ''}`} aria-expanded={ouvert} onClick={basculer}>
          <Icone nom="commentaire" taille={16} /> <span>{nombreCommentaires}</span> commentaire{nombreCommentaires > 1 ? 's' : ''}
        </button>
      </div>
      <MessageErreur erreur={action.erreur} />
      {ouvert && (
        <div className="commentaires">
          {etat?.commentaires.length === 0 && <p className="aide">Pas encore de commentaire.</p>}
          <ul>
            {etat?.commentaires.map((c) => (
              <li key={c.id}>
                <p className="commentaire-entete">
                  <strong>{c.auteur}</strong>{ROLES[c.roleAuteur] && <span className="badge statut-publie">{ROLES[c.roleAuteur]}</span>}
                  <small>{DATE.format(new Date(c.creeLe))}</small>
                  {c.supprimable && (
                    <button type="button" className="bouton-icone" aria-label="Effacer ce commentaire" onClick={() => effacer(c)}><Icone nom="supprimer" taille={14} /></button>
                  )}
                </p>
                <p className="commentaire-texte" dir="auto">{c.texte}</p>
              </li>
            ))}
          </ul>
          {utilisateur ? (
            <form className="commentaire-saisie" onSubmit={commenter}>
              <textarea rows={2} maxLength={1000} placeholder="Votre commentaire…" aria-label="Votre commentaire" value={texte} onChange={(e) => setTexte(e.target.value)} />
              <button type="submit" className="bouton bouton-pilule bouton-petit" disabled={action.envoi || texte.trim().length < 2}>Publier</button>
            </form>
          ) : <p className="aide"><Link to="/connexion?retour=%2Fannonces">Connectez-vous</Link> pour réagir et commenter.</p>}
        </div>
      )}
    </div>
  )
}

// Sans compte, le bouton mène à la connexion (on revient ensuite sur les annonces)
function BoutonReaction({ connecte, actif, occupe, reagir, icone, libelle, nombre }) {
  const contenu = <><Icone nom={icone} taille={16} /> <span>{nombre}</span><span className="visuellement-cache"> {libelle}</span></>
  if (!connecte) return <Link to="/connexion?retour=%2Fannonces" className="bouton-reaction" title={`${libelle} : connectez-vous`}>{contenu}</Link>
  return (
    <button type="button" className={`bouton-reaction${actif ? ' actif' : ''}`} aria-pressed={actif} disabled={occupe} onClick={reagir} title={libelle}>
      {contenu}
    </button>
  )
}
