import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { api } from '../api.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Avatar } from './Avatar.jsx'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'

// Sur la page d'un professeur : ce que les autres disent de lui, et écrire sa propre recommandation.
// Le professeur masque celles qu'il ne veut pas montrer ; l'administration en supprime (modération).
export function Recommandations({ prof, recharger }) {
  const { utilisateur } = useSession()
  const { pathname } = useLocation()
  const action = useEnvoi()
  const [texte, setTexte] = useState(prof.maRecommandation ?? '')
  const [edition, setEdition] = useState(false)
  const visibles = prof.recommandations
  const peutEcrire = utilisateur && !prof.moi
  const formulaire = peutEcrire && (edition || !prof.maRecommandation)

  function envoyer(e) {
    e.preventDefault()
    action.envoyer(() => api.put(`/profs/${prof.pseudo}/recommandation`, { texte })).then(() => { setEdition(false); recharger() }).catch(() => {})
  }
  const retirer = () => {
    if (!window.confirm(t('Retirer votre recommandation ?'))) return
    action.envoyer(() => api.supprimer(`/profs/${prof.pseudo}/recommandation`)).then(() => { setTexte(''); recharger() }).catch(() => {})
  }
  const masquer = (r) => action.envoyer(() => api.patch(`/createur/recommandations/${r.id}`, { masque: !r.masque })).then(recharger).catch(() => {})
  const supprimer = (r) => {
    if (!window.confirm(t('Supprimer la recommandation de {auteur} ?', { auteur: r.auteur }))) return
    action.envoyer(() => api.supprimer(`/admin/recommandations/${r.id}`)).then(recharger).catch(() => {})
  }

  return (
    <section className="feuille" aria-labelledby="titre-recommandations">
      <div className="feuille-entete">
        <h2 className="feuille-titre" id="titre-recommandations">{t('Recommandations')}</h2>
        {visibles.length > 0 && <span className="feuille-compte">{pluriel(visibles.filter((r) => !r.masque).length, 'recommandation')}</span>}
      </div>
      {visibles.length === 0 && !formulaire && <p className="aide">{t('Pas encore de recommandation.')}</p>}
      {visibles.length > 0 && (
        <ul className="liste-recommandations">
          {visibles.map((r) => (
            <li key={r.id} className={`carte-recommandation${r.masque ? ' masquee' : ''}`}>
              <Avatar utilisateur={{ pseudo: r.auteur, avatar: r.avatarAuteur }} />
              <div>
                <p className="recommandation-texte" dir="auto">{r.texte}</p>
                <p className="meta">
                  <strong>{r.auteur}</strong> · {formaterDateCourte(r.creeLe)}
                  {r.masque && <> · <span className="badge statut-brouillon">{t('Masquée')}</span></>}
                </p>
                <div className="recommandation-actions">
                  {r.mienne && !edition && (
                    <>
                      <button type="button" className="bouton-lien" onClick={() => { setTexte(r.texte); setEdition(true) }}>{t('Modifier')}</button>
                      <button type="button" className="bouton-lien" onClick={retirer}>{t('Retirer')}</button>
                    </>
                  )}
                  {prof.moi && (
                    <button type="button" className="bouton-lien" disabled={action.envoi} onClick={() => masquer(r)}>
                      {r.masque ? t('Afficher sur ma page') : t('Masquer de ma page')}
                    </button>
                  )}
                  {utilisateur?.role === 'ADMIN' && !prof.moi && (
                    <button type="button" className="bouton-lien bouton-lien-danger" disabled={action.envoi} onClick={() => supprimer(r)}>{t('Supprimer (administration)')}</button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {formulaire && (
        <form className="formulaire-recommandation" onSubmit={envoyer}>
          <label htmlFor="ma-recommandation">{prof.maRecommandation ? t('Modifier ma recommandation') : `Recommander ${prof.pseudo}`}</label>
          <textarea id="ma-recommandation" rows={3} maxLength={500} dir="auto" value={texte} onChange={(e) => setTexte(e.target.value)}
            placeholder={t('Ce qui vous a aidé : ses explications, ses quiz, sa disponibilité…')} />
          <small className="aide">{texte.length}{' '}{t('/ 500. Votre pseudo s’affiche avec votre recommandation.')}</small>
          <div className="formulaire-avis-actions">
            <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={action.envoi || texte.trim().length < 10}>
              <Icone nom="jaime" taille={16} /> {prof.maRecommandation ? t('Enregistrer') : t('Recommander')}
            </button>
            {edition && <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={() => setEdition(false)}>{t('Annuler')}</button>}
          </div>
        </form>
      )}
      {!utilisateur && (
        <p className="aide"><Link to={`/connexion?retour=${encodeURIComponent(pathname)}`}>{t('Connectez-vous')}</Link>{' '}{t('pour recommander ce professeur.')}</p>
      )}
      <MessageErreur erreur={action.erreur} />
    </section>
  )
}
