import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../api.js'
import { useSession } from '../session/useSession.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { Avatar } from './Avatar.jsx'
import { Chargement } from './Chargement.jsx'
import { EnTetePage } from './EnTetePage.jsx'
import { EtatVide } from './EtatVide.jsx'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { LOCALE, t } from '../outils/langue.js'

const ROLES = { JOUEUR: t('Élève'), CREATEUR: t('Professeur'), ADMIN: t('Administration') }
const HEURE = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// La messagerie : à gauche, les discussions de classe puis les conversations privées ; à droite, celle qui est
// ouverte (sur téléphone, l'une puis l'autre). « Nouvelle discussion » : un contact proposé (sa classe, ses
// professeurs) ou n'importe qui, cherché par son pseudo. L'adresse garde la conversation ouverte (?avec= ou ?classe=).
export function Messagerie({ resume }) {
  const [url, setUrl] = useSearchParams()
  const avec = url.get('avec')
  const classe = url.get('classe')
  const [nouvelle, setNouvelle] = useState(false)
  const conversations = useApi('/messages')
  const discussions = useApi('/discussions')
  const ouvrir = (params) => { setNouvelle(false); setUrl(params ?? {}) }

  // Les listes se mettent à jour toutes les 15 s (nouveaux messages)
  const rechargerConversations = conversations.recharger
  const rechargerDiscussions = discussions.recharger
  useEffect(() => {
    const minuteur = setInterval(() => { rechargerConversations(); rechargerDiscussions() }, 15000)
    return () => clearInterval(minuteur)
  }, [rechargerConversations, rechargerDiscussions])

  const ouverte = avec || classe
  return (
    <>
      <EnTetePage titre={t('Messages')} resume={resume} />
      <div className={`messagerie${ouverte || nouvelle ? ' conversation-ouverte' : ''}`}>
        <aside className="carte messagerie-liste" aria-label={t('Conversations')}>
          <button type="button" className="bouton bouton-pilule bouton-citron nouvelle-discussion" onClick={() => { setUrl({}); setNouvelle(true) }}>
            <Icone nom="plus" taille={16} />{' '}{t('Nouvelle discussion')}
          </button>
          {discussions.donnees?.length > 0 && (
            <>
              <p className="messagerie-titre">{t('Classe')}</p>
              <ul>
                {discussions.donnees.map((d) => (
                  <li key={d.id}>
                    <button type="button" className={`conversation${d.id === classe ? ' active' : ''}${d.nonLus ? ' non-lue' : ''}`} onClick={() => ouvrir({ classe: d.id })}>
                      <span className="conversation-avatar conversation-groupe" aria-hidden="true"><Icone nom="utilisateurs" taille={18} /></span>
                      <span className="conversation-texte">
                        <strong>{d.nom} <small>{d.membres + 1}{' '}{t('membres')}{d.discussionOuverte ? '' : t(' · fermée')}</small></strong>
                        <span>{d.dernierTexte ?? t('Discussion de la classe')}</span>
                      </span>
                      {d.nonLus > 0 && <span className="compteur">{d.nonLus}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="messagerie-titre">{t('Privé')}</p>
          {conversations.chargement && !conversations.donnees && <Chargement />}
          {conversations.donnees?.length === 0 && <p className="aide messagerie-vide">{t('Aucune conversation privée. « Nouvelle discussion » pour écrire à quelqu’un.')}</p>}
          <ul>
            {conversations.donnees?.map((c) => (
              <li key={c.id}>
                <button type="button" className={`conversation${c.id === avec ? ' active' : ''}${c.nonLus ? ' non-lue' : ''}`} onClick={() => ouvrir({ avec: c.id })}>
                  <Avatar utilisateur={c} />
                  <span className="conversation-texte">
                    <strong>{c.pseudo} <small>{ROLES[c.role]}</small></strong>
                    <span>{c.dernierDeMoi ? t('Vous : ') : ''}{c.dernierTexte}</span>
                  </span>
                  {c.nonLus > 0 && <span className="compteur">{c.nonLus}</span>}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className="carte messagerie-fil">
          {nouvelle && <Recherche fermer={() => setNouvelle(false)} choisir={(id) => ouvrir({ avec: id })} />}
          {!nouvelle && avec && <Fil key={avec} id={avec} fermer={() => ouvrir(null)} change={rechargerConversations} />}
          {!nouvelle && !avec && classe && <FilClasse key={classe} id={classe} fermer={() => ouvrir(null)} change={rechargerDiscussions} />}
          {!nouvelle && !ouverte && <EtatVide icone="courriel" titre={t('Choisissez une conversation')} texte={t('Ou « Nouvelle discussion » pour écrire à un camarade, un professeur, ou chercher quelqu’un.')} />}
        </section>
      </div>
    </>
  )
}

// Nouvelle discussion : les contacts proposés, et la recherche par pseudo
const TITRES_CONTACTS = { JOUEUR: t('Ma classe et mes professeurs'), CREATEUR: t('Mes élèves et l’administration'), ADMIN: t('Les professeurs et l’administration') }

function Recherche({ fermer, choisir }) {
  const { utilisateur } = useSession()
  const contacts = useApi('/messages/contacts')
  const [q, setQ] = useState('')
  const [trouves, setTrouves] = useState(null)
  useEffect(() => {
    const motif = q.trim()
    if (motif.length < 2) return undefined
    let vivant = true
    const tx = setTimeout(() => {
      api.get(`/messages/recherche?q=${encodeURIComponent(motif)}`).then((r) => { if (vivant) setTrouves(r) }).catch(() => {})
    }, 300)
    return () => { vivant = false; clearTimeout(tx) }
  }, [q])
  const liste = q.trim().length >= 2 ? trouves : contacts.donnees
  return (
    <div className="recherche-contact">
      <header className="fil-entete">
        <button type="button" className="bouton-icone fil-retour" aria-label={t('Retour aux conversations')} onClick={fermer}><Icone nom="retour" taille={18} /></button>
        <strong>{t('Nouvelle discussion')}</strong>
      </header>
      <label className="champ">
        <span>{t('Chercher quelqu’un par son pseudo')}</span>
        <input type="search" autoFocus placeholder={t('Pseudo…')} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <p className="messagerie-titre">{q.trim().length >= 2 ? t('Résultats') : TITRES_CONTACTS[utilisateur?.role] ?? t('Mes contacts')}</p>
      {liste?.length === 0 && <p className="aide">{q.trim().length >= 2 ? t('Personne avec ce pseudo (ou cette personne n’accepte que sa classe).') : utilisateur?.role === 'JOUEUR' ? t('Rejoignez une classe pour voir vos camarades et vos professeurs, ou cherchez quelqu’un par son pseudo.') : t('Pas encore de contact : cherchez quelqu’un par son pseudo.')}</p>}
      <ul className="liste-contacts">
        {liste?.map((c) => (
          <li key={c.id}>
            <button type="button" className="conversation" onClick={() => choisir(c.id)}>
              <Avatar utilisateur={c} />
              <span className="conversation-texte">
                <strong>{c.pseudo}</strong>
                <span>{c.detail ?? ROLES[c.role]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Une zone de saisie : Entrée envoie, Maj+Entrée va à la ligne
function Saisie({ envoyer, envoi, placeholder = t('Votre message…') }) {
  const [texte, setTexte] = useState('')
  function soumettre(e) {
    e.preventDefault()
    if (!texte.trim()) return
    envoyer(texte).then(() => setTexte('')).catch(() => {})
  }
  return (
    <form className="fil-saisie" onSubmit={soumettre}>
      <textarea rows={2} maxLength={2000} placeholder={placeholder} aria-label={t('Votre message')} value={texte} dir="auto"
        onChange={(e) => setTexte(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (texte.trim()) e.currentTarget.form.requestSubmit() } }} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi || !texte.trim()}><Icone nom="fleche" taille={16} />{' '}{t('Envoyer')}</button>
    </form>
  )
}

function useDefilementEnBas(nombre) {
  const bas = useRef(null)
  useEffect(() => { bas.current?.scrollIntoView({ block: 'end' }) }, [nombre])
  return bas
}

function signaler(action, corps) {
  const motif = window.prompt(t('Pourquoi signalez-vous ce message ? (insulte, harcèlement, spam…)'))
  if (!motif) return
  action.envoyer(() => api.post('/signalements', { ...corps, motif })).then((r) => window.alert(r.message)).catch(() => {})
}

// Une conversation privée
function Fil({ id, fermer, change }) {
  const { donnees, erreur, chargement, recharger } = useApi(`/messages/${id}`)
  const action = useEnvoi()
  useEffect(() => {
    const minuteur = setInterval(recharger, 8000)
    return () => clearInterval(minuteur)
  }, [recharger])
  const bas = useDefilementEnBas(donnees?.messages.length)

  if (chargement && !donnees) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} />
  const { partenaire, messages, peutRepondre, bloque } = donnees
  const envoyer = (texte) => action.envoyer(() => api.post(`/messages/${id}`, { texte })).then(() => { recharger(); change() })
  const basculerBlocage = () => {
    if (!bloque && !window.confirm(t('Bloquer {pseudo} ? Vous ne pourrez plus vous écrire.', { pseudo: partenaire.pseudo }))) return
    action.envoyer(() => (bloque ? api.supprimer(`/messages/${id}/blocage`) : api.put(`/messages/${id}/blocage`))).then(() => { recharger(); change() }).catch(() => {})
  }
  return (
    <>
      <header className="fil-entete">
        <button type="button" className="bouton-icone fil-retour" aria-label={t('Retour aux conversations')} onClick={fermer}><Icone nom="retour" taille={18} /></button>
        <Avatar utilisateur={partenaire} />
        <span className="fil-entete-nom"><strong>{partenaire.pseudo}</strong> <small>{ROLES[partenaire.role]}</small></span>
        {partenaire.role !== 'ADMIN' && (
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={basculerBlocage}>
            {bloque ? t('Débloquer') : t('Bloquer')}
          </button>
        )}
      </header>
      <ol className="fil-messages" aria-live="polite">
        {messages.length === 0 && <li className="aide">{t('Écrivez le premier message.')}</li>}
        {messages.map((m) => (
          <li key={m.id} className={`bulle${m.deMoi ? ' de-moi' : ''}`}>
            <p dir="auto">{m.texte}</p>
            <small>
              {HEURE.format(new Date(m.envoyeLe))}{m.deMoi && m.luLe ? t(' · lu') : ''}
              {!m.deMoi && <button type="button" className="bouton-lien lien-signaler" onClick={() => signaler(action, { messageId: m.id })}>{t('Signaler')}</button>}
            </small>
          </li>
        ))}
        <li ref={bas} aria-hidden="true" />
      </ol>
      <MessageErreur erreur={action.erreur} />
      {peutRepondre
        ? <Saisie envoyer={envoyer} envoi={action.envoi} />
        : <p className="aide">{bloque ? t('Vous avez bloqué cette personne.') : t('Vous ne pouvez pas écrire à cette personne.')}</p>}
    </>
  )
}

// La discussion d'une classe : tous les élèves et le professeur
function FilClasse({ id, fermer, change }) {
  const { donnees, erreur, chargement, recharger } = useApi(`/discussions/${id}`)
  const action = useEnvoi()
  useEffect(() => {
    const minuteur = setInterval(recharger, 5000)
    return () => clearInterval(minuteur)
  }, [recharger])
  useEffect(() => { change() }, [change, donnees?.messages.length])       // les non lus de la liste
  const bas = useDefilementEnBas(donnees?.messages.length)

  if (chargement && !donnees) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} />
  const { classe, messages } = donnees
  const envoyer = (texte) => action.envoyer(() => api.post(`/discussions/${id}`, { texte })).then(recharger)
  const effacer = (m) => {
    if (!window.confirm(t('Effacer ce message pour toute la classe ?'))) return
    action.envoyer(() => api.supprimer(`/discussions/${id}/messages/${m.id}`)).then(recharger).catch(() => {})
  }
  const ouvrirOuFermer = () => action.envoyer(() => api.patch(`/createur/classes/${id}/discussion`, { ouverte: !classe.ouverte })).then(recharger).catch(() => {})

  return (
    <>
      <header className="fil-entete">
        <button type="button" className="bouton-icone fil-retour" aria-label={t('Retour aux conversations')} onClick={fermer}><Icone nom="retour" taille={18} /></button>
        <span className="conversation-avatar conversation-groupe" aria-hidden="true"><Icone nom="utilisateurs" taille={18} /></span>
        <span className="fil-entete-nom"><strong>{classe.nom}</strong> <small>{classe.ouverte ? t('Discussion de la classe') : t('Discussion fermée')}</small></span>
        {classe.prof && (
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={ouvrirOuFermer}>
            <Icone nom={classe.ouverte ? 'cadenas' : 'site'} taille={14} /> {classe.ouverte ? t('Fermer') : t('Rouvrir')}
          </button>
        )}
      </header>
      <ol className="fil-messages" aria-live="polite">
        {messages.length === 0 && <li className="aide">{t('Personne n’a encore écrit. Lancez la discussion !')}</li>}
        {messages.map((m) => (
          <li key={m.id} className={`bulle bulle-groupe${m.deMoi ? ' de-moi' : ''}${m.efface ? ' effacee' : ''}`}>
            {!m.deMoi && (
              <span className="bulle-auteur">
                <Avatar utilisateur={{ pseudo: m.auteur, avatar: m.avatarAuteur }} />
                <strong>{m.auteur}</strong>{m.roleAuteur !== 'JOUEUR' && <small> · {ROLES[m.roleAuteur]}</small>}
              </span>
            )}
            <p dir="auto">{m.efface ? t('Message effacé') : m.texte}</p>
            <small>
              {HEURE.format(new Date(m.envoyeLe))}
              {!m.efface && (m.deMoi || classe.prof) && <button type="button" className="bouton-lien lien-signaler" onClick={() => effacer(m)}>{t('Effacer')}</button>}
              {!m.efface && !m.deMoi && !classe.prof && <button type="button" className="bouton-lien lien-signaler" onClick={() => signaler(action, { messageClasseId: m.id })}>{t('Signaler')}</button>}
            </small>
          </li>
        ))}
        <li ref={bas} aria-hidden="true" />
      </ol>
      <MessageErreur erreur={action.erreur} />
      {classe.ouverte || classe.prof
        ? <Saisie envoyer={envoyer} envoi={action.envoi} placeholder={t('Écrire à la classe {nom}…', { nom: classe.nom })} />
        : <p className="aide">{t('Le professeur a fermé la discussion pour l’instant.')}</p>}
    </>
  )
}
