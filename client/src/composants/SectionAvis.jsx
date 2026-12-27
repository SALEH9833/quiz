import { useState } from 'react'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Apparition } from './Apparition.jsx'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { garderNomVisiteur, lireNomVisiteur } from '../outils/visiteur.js'
import { pluriel } from '../outils/format.js'
import { Avatar } from './Avatar.jsx'
import { LOCALE, t } from '../outils/langue.js'

const DATE = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' })
const ROLES = { CREATEUR: 'Professeur', ADMIN: 'Équipe' }
const LIBELLES = ['', t('Décevant'), t('Moyen|avis'), t('Bien'), t('Très bien'), t('Excellent')]

// Des étoiles pleines (la note) et vides (le reste)
export function Etoiles({ note, taille = 16 }) {
  return (
    <span className="etoiles" role="img" aria-label={`${note} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => <Icone key={n} nom="note" taille={taille} className={n <= Math.floor(note + 0.25) ? 'pleine' : ''} />)}
    </span>
  )
}

// Accueil : les avis publiés, la note moyenne, et le formulaire pour donner le sien (avec ou sans compte)
export function SectionAvis() {
  const avis = useApi('/avis')
  const [ouvert, setOuvert] = useState(false)
  const [merci, setMerci] = useState(null)
  const d = avis.donnees

  return (
    <section className="feuille" id="avis" aria-labelledby="titre-avis">
      <div className="feuille-entete">
        <h2 className="feuille-titre" id="titre-avis">{t('Avis')}</h2>
        {d?.nombre > 0 && (
          <span className="feuille-compte avis-resume">
            <Etoiles note={d.moyenne} /> {String(d.moyenne).replace('.', ',')} / 5, {pluriel(d.nombre, 'avis', 'avis')}
          </span>
        )}
      </div>

      {d && d.avis.length === 0 && !ouvert && !merci && <p className="aide">{t('Pas encore d’avis publié. Soyez le premier à donner le vôtre !')}</p>}
      {d?.avis.length > 0 && (
        <div className="grille-avis">
          {d.avis.map((a, i) => (
            <Apparition key={a.id} className="carte-avis" delai={i * 60}>
              <Etoiles note={a.note} />
              <p className="avis-texte" dir="auto">{a.texte}</p>
              <p className="avis-auteur">
                {a.roleAuteur !== 'VISITEUR' && <Avatar utilisateur={{ pseudo: a.auteur, avatar: a.avatarAuteur }} />}
                <strong dir="auto">{a.auteur}</strong>
                {ROLES[a.roleAuteur] && <span className="badge statut-publie">{ROLES[a.roleAuteur]}</span>}
                <small>{DATE.format(new Date(a.creeLe))}</small>
              </p>
            </Apparition>
          ))}
        </div>
      )}

      {merci && <p className="alerte alerte-succes" role="status">{merci}</p>}
      {ouvert
        ? <FormulaireAvis fermer={() => setOuvert(false)} envoye={(m) => { setMerci(m); setOuvert(false); avis.recharger() }} />
        : !merci && (
          <button type="button" className="bouton bouton-pilule bouton-citron avis-ouvrir" onClick={() => setOuvert(true)}>
            <Icone nom="note" taille={16} />{' '}{t('Donner mon avis')}
          </button>
        )}
    </section>
  )
}

function FormulaireAvis({ fermer, envoye }) {
  const { utilisateur } = useSession()
  const action = useEnvoi()
  const [note, setNote] = useState(0)
  const [survol, setSurvol] = useState(0)
  const [texte, setTexte] = useState('')
  const [nom, setNom] = useState(lireNomVisiteur)

  function envoyer(e) {
    e.preventDefault()
    const corps = utilisateur ? { note, texte } : { note, texte, nom: nom.trim() || undefined }
    if (!utilisateur) garderNomVisiteur(nom)
    action.envoyer(() => api.post('/avis', corps)).then((r) => envoye(r.message)).catch(() => {})
  }
  const montree = survol || note

  return (
    <form className="formulaire-avis" onSubmit={envoyer}>
      <fieldset className="choix-etoiles" onMouseLeave={() => setSurvol(0)}>
        <legend>{t('Votre note')}</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} onMouseEnter={() => setSurvol(n)} title={LIBELLES[n]}>
            <input type="radio" name="note" value={n} checked={note === n} onChange={() => setNote(n)} className="visuellement-cache" />
            <Icone nom="note" taille={28} className={n <= montree ? 'pleine' : ''} />
            <span className="visuellement-cache">{n}{' '}{t('sur 5,')}{' '}{LIBELLES[n]}</span>
          </label>
        ))}
        <span className="choix-etoiles-libelle" aria-hidden="true">{LIBELLES[montree]}</span>
      </fieldset>
      {!utilisateur && (
        <label className="champ">
          <span>{t('Votre nom (facultatif)')}</span>
          <input type="text" maxLength={40} autoComplete="nickname" value={nom} onChange={(e) => setNom(e.target.value)} />
        </label>
      )}
      <label className="champ">
        <span>{t('Votre avis')}</span>
        <textarea rows={3} maxLength={500} required placeholder={t('Ce qui vous plaît, ce qui manque…')} value={texte} onChange={(e) => setTexte(e.target.value)} />
        <small className="aide">{texte.length} / 500</small>
      </label>
      <MessageErreur erreur={action.erreur} />
      <div className="formulaire-avis-actions">
        <button type="submit" className="bouton bouton-pilule" disabled={action.envoi || note === 0 || texte.trim().length < 5}>{t('Envoyer mon avis')}</button>
        <button type="button" className="bouton bouton-secondaire bouton-pilule" onClick={fermer}>{t('Annuler')}</button>
      </div>
    </form>
  )
}
