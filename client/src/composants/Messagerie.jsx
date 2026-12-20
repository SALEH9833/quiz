import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { Chargement } from './Chargement.jsx'
import { EnTetePage } from './EnTetePage.jsx'
import { EtatVide } from './EtatVide.jsx'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'

const ROLES = { JOUEUR: 'Élève', CREATEUR: 'Professeur', ADMIN: 'Administration' }
const HEURE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// La messagerie : les conversations à gauche, la conversation ouverte à droite (sur téléphone, l'une puis l'autre)
// Élève ↔ ses professeurs, professeur ↔ ses élèves et l'administration. Pas de messages entre élèves.
export function Messagerie({ resume }) {
  const [url, setUrl] = useSearchParams()
  const ouverte = url.get('avec')
  const conversations = useApi('/messages')
  const contacts = useApi('/messages/contacts')
  const ouvrir = (id) => setUrl(id ? { avec: id } : {})

  // Les conversations se mettent à jour toutes les 15 s (nouveaux messages)
  const recharger = conversations.recharger
  useEffect(() => {
    const minuteur = setInterval(recharger, 15000)
    return () => clearInterval(minuteur)
  }, [recharger])

  const nouveaux = contacts.donnees?.filter((c) => !conversations.donnees?.some((x) => x.id === c.id)) ?? []

  return (
    <>
      <EnTetePage titre="Messages" resume={resume} />
      <div className={`messagerie${ouverte ? ' conversation-ouverte' : ''}`}>
        <aside className="carte messagerie-liste" aria-label="Conversations">
          {nouveaux.length > 0 && (
            <label className="nouveau-message">
              <Icone nom="plus" taille={16} />
              <select value="" aria-label="Écrire à…" onChange={(e) => ouvrir(e.target.value)}>
                <option value="">Écrire à…</option>
                {nouveaux.map((c) => <option key={c.id} value={c.id}>{c.pseudo} · {c.detail ?? ROLES[c.role]}</option>)}
              </select>
            </label>
          )}
          {conversations.chargement && !conversations.donnees && <Chargement />}
          {conversations.donnees?.length === 0 && (
            <p className="aide messagerie-vide">Aucune conversation pour l’instant.{nouveaux.length ? ' Choisissez à qui écrire ci-dessus.' : ''}</p>
          )}
          <ul>
            {conversations.donnees?.map((c) => (
              <li key={c.id}>
                <button type="button" className={`conversation${c.id === ouverte ? ' active' : ''}${c.nonLus ? ' non-lue' : ''}`} onClick={() => ouvrir(c.id)}>
                  <span className="conversation-avatar" aria-hidden="true">{c.pseudo[0].toUpperCase()}</span>
                  <span className="conversation-texte">
                    <strong>{c.pseudo} <small>{ROLES[c.role]}</small></strong>
                    <span>{c.dernierDeMoi ? 'Vous : ' : ''}{c.dernierTexte}</span>
                  </span>
                  {c.nonLus > 0 && <span className="compteur">{c.nonLus}</span>}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className="carte messagerie-fil">
          {ouverte
            ? <Fil key={ouverte} id={ouverte} fermer={() => ouvrir(null)} envoye={recharger} />
            : <EtatVide icone="courriel" titre="Choisissez une conversation" texte="Ou écrivez à quelqu’un avec « Écrire à… »." />}
        </section>
      </div>
    </>
  )
}

function Fil({ id, fermer, envoye }) {
  const { donnees, erreur, chargement, recharger } = useApi(`/messages/${id}`)
  const action = useEnvoi()
  const [texte, setTexte] = useState('')
  const bas = useRef(null)

  useEffect(() => {
    const minuteur = setInterval(recharger, 10000)
    return () => clearInterval(minuteur)
  }, [recharger])
  const nombre = donnees?.messages.length
  useEffect(() => { bas.current?.scrollIntoView({ block: 'end' }) }, [nombre])

  function envoyer(e) {
    e.preventDefault()
    action.envoyer(() => api.post(`/messages/${id}`, { texte }))
      .then(() => { setTexte(''); recharger(); envoye() }).catch(() => {})
  }

  if (chargement && !donnees) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} />
  const { partenaire, messages, peutRepondre } = donnees
  return (
    <>
      <header className="fil-entete">
        <button type="button" className="bouton-icone fil-retour" aria-label="Retour aux conversations" onClick={fermer}><Icone nom="retour" taille={18} /></button>
        <strong>{partenaire.pseudo}</strong> <small>{ROLES[partenaire.role]}</small>
      </header>
      <ol className="fil-messages" aria-live="polite">
        {messages.length === 0 && <li className="aide">Écrivez le premier message.</li>}
        {messages.map((m) => (
          <li key={m.id} className={`bulle${m.deMoi ? ' de-moi' : ''}`}>
            <p dir="auto">{m.texte}</p>
            <small>{HEURE.format(new Date(m.envoyeLe))}{m.deMoi && m.luLe ? ' · lu' : ''}</small>
          </li>
        ))}
        <li ref={bas} aria-hidden="true" />
      </ol>
      <MessageErreur erreur={action.erreur} />
      {peutRepondre ? (
        <form className="fil-saisie" onSubmit={envoyer}>
          <textarea rows={2} maxLength={2000} placeholder="Votre message…" aria-label="Votre message" value={texte}
            onChange={(e) => setTexte(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (texte.trim()) e.currentTarget.form.requestSubmit() } }} />
          <button type="submit" className="bouton bouton-pilule" disabled={action.envoi || !texte.trim()}><Icone nom="fleche" taille={16} /> Envoyer</button>
        </form>
      ) : <p className="aide">Vous ne pouvez plus écrire à cette personne.</p>}
    </>
  )
}
