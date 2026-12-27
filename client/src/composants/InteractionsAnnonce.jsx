import { useState } from 'react'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { garderNomVisiteur, lireNomVisiteur } from '../outils/visiteur.js'
import { Avatar } from './Avatar.jsx'
import { LOCALE, pluriel, t } from '../outils/langue.js'

const DATE = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const ROLES = { CREATEUR: [t('Professeur'), 'statut-publie'], ADMIN: [t('Équipe'), 'statut-publie'], VISITEUR: [t('Sans compte'), 'statut-brouillon'] }


// Sous une annonce : j'aime, je n'aime pas, et les commentaires (ouverts au clic)
export function InteractionsAnnonce({ annonceId, compteurs }) {
  const { utilisateur } = useSession()
  const action = useEnvoi()
  const [etat, setEtat] = useState(null)              // détail chargé (après un clic) : compteurs + commentaires
  const [ouvert, setOuvert] = useState(false)
  const [texte, setTexte] = useState('')
  const [nom, setNom] = useState(lireNomVisiteur)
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
    const corps = utilisateur ? { texte } : { texte, nom: nom.trim() || undefined }
    if (!utilisateur) garderNomVisiteur(nom)
    action.envoyer(() => api.post(`/annonces/${annonceId}/commentaires`, corps)).then((r) => { setEtat(r); setTexte('') }).catch(() => {})
  }
  const effacer = (c) => {
    if (!window.confirm(t('Effacer ce commentaire ?'))) return
    action.envoyer(() => api.supprimer(`/annonces/${annonceId}/commentaires/${c.id}`))
      .then(() => api.get(`/annonces/${annonceId}/interactions`)).then(setEtat).catch(() => {})
  }

  return (
    <div className="interactions-annonce">
      <div className="barre-reactions">
        <BoutonReaction actif={vu.maReaction === 1} occupe={action.envoi} reagir={() => reagir(1)}
          icone="jaime" libelle={t('J’aime')} nombre={vu.jaime} />
        <BoutonReaction actif={vu.maReaction === -1} occupe={action.envoi} reagir={() => reagir(-1)}
          icone="jaimePas" libelle={t('Je n’aime pas')} nombre={vu.jaimePas} />
        <button type="button" className={`bouton-reaction${ouvert ? ' actif' : ''}`} aria-expanded={ouvert} onClick={basculer}>
          <Icone nom="commentaire" taille={16} /> <span>{pluriel(nombreCommentaires, 'commentaire')}</span>
        </button>
      </div>
      <MessageErreur erreur={action.erreur} />
      {ouvert && (
        <div className="commentaires">
          {etat?.commentaires.length === 0 && <p className="aide">{t('Pas encore de commentaire.')}</p>}
          <ul>
            {etat?.commentaires.map((c) => (
              <li key={c.id}>
                <p className="commentaire-entete">
                  {c.roleAuteur !== 'VISITEUR' && <Avatar utilisateur={{ pseudo: c.auteur, avatar: c.avatarAuteur }} />}
                  <strong dir="auto">{c.auteur}</strong>{ROLES[c.roleAuteur] && <span className={`badge ${ROLES[c.roleAuteur][1]}`}>{ROLES[c.roleAuteur][0]}</span>}
                  <small>{DATE.format(new Date(c.creeLe))}</small>
                  {c.supprimable && (
                    <button type="button" className="bouton-icone" aria-label={t('Effacer ce commentaire')} onClick={() => effacer(c)}><Icone nom="supprimer" taille={14} /></button>
                  )}
                </p>
                <p className="commentaire-texte" dir="auto">{c.texte}</p>
              </li>
            ))}
          </ul>
          <form className="commentaire-saisie" onSubmit={commenter}>
            {!utilisateur && (
              <input type="text" maxLength={40} placeholder={t('Votre nom (facultatif)')} aria-label={t('Votre nom (facultatif)')} autoComplete="nickname"
                value={nom} onChange={(e) => setNom(e.target.value)} />
            )}
            <textarea rows={2} maxLength={1000} placeholder={t('Votre commentaire…')} aria-label={t('Votre commentaire')} value={texte} onChange={(e) => setTexte(e.target.value)} />
            <button type="submit" className="bouton bouton-pilule bouton-petit" disabled={action.envoi || texte.trim().length < 2}>{t('Publier')}</button>
          </form>
        </div>
      )}
    </div>
  )
}

// Avec ou sans compte : un visiteur est reconnu par un cookie, sa réaction reste la sienne
function BoutonReaction({ actif, occupe, reagir, icone, libelle, nombre }) {
  return (
    <button type="button" className={`bouton-reaction${actif ? ' actif' : ''}`} aria-pressed={actif} disabled={occupe} onClick={reagir} title={libelle}>
      <Icone nom={icone} taille={16} /> <span>{nombre}</span><span className="visuellement-cache"> {libelle}</span>
    </button>
  )
}
