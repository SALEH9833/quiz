import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { Avatar } from '../composants/Avatar.jsx'
import { Champ } from '../composants/Champ.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Icone } from '../composants/Icone.jsx'
import { TableTriable } from '../composants/TableTriable.jsx'
import { BarreReussite } from '../composants/BarreReussite.jsx'
import { formaterDate, formaterDateCourte, formaterDuree } from '../outils/format.js'

// BF-P10 (historique) et BF-P11 (modifier son profil)
export function Profil() {
  const { utilisateur } = useSession()
  const historique = useApi('/comptes/moi/parties')
  const parties = historique.donnees ?? []
  const meilleur = parties.reduce((m, p) => Math.max(m, p.score), 0)
  const total = parties.reduce((t, p) => t + p.score, 0)
  const bonnes = parties.reduce((t, p) => t + p.bonnesReponses, 0)
  const questions = parties.reduce((t, p) => t + p.nombreQuestions, 0)

  return (
    <section className="page">
      <div className="plateau plateau-profil">
        <div className="profil-entete">
          <Avatar utilisateur={utilisateur} grand />
          <div>
            <p className="plateau-categorie">Mon espace joueur</p>
            <h1>{utilisateur.pseudo}</h1>
            <p className="meta">{utilisateur.email} · membre depuis le {formaterDate(utilisateur.creeLe)}</p>
          </div>
        </div>
        <dl className="profil-chiffres">
          <div><dt>Parties jouées</dt><dd>{parties.length}</dd></div>
          <div><dt>Meilleur score</dt><dd>{meilleur}</dd></div>
          <div><dt>Points cumulés</dt><dd>{total}</dd></div>
          <div><dt>Bonnes réponses</dt><dd>{questions ? Math.round((bonnes / questions) * 100) : 0} %</dd></div>
        </dl>
      </div>

      <div className="titre-actions">
        <h2 className="titre-serif">Mes parties</h2>
        <Link to="/" className="bouton bouton-pilule bouton-citron">Jouer un quiz <Icone nom="fleche" /></Link>
      </div>
      <Historique {...historique} />

      <h2 className="titre-serif">Mon profil</h2>
      <div className="grille-formulaires">
        <FormulaireInfos />
        <FormulaireEmail />
        <FormulaireMotDePasse />
      </div>
    </section>
  )
}

const COLONNES = [
  { cle: 'quiz', titre: 'Quiz', rendu: (p) => (
    <>
      <Link to={`/quiz/${p.quizId}`}>{p.quiz}</Link>
      {p.retireeDuClassement && <span className="badge badge-difficile" title="Retirée par un administrateur"> hors classement</span>}
    </>
  ) },
  { cle: 'score', titre: 'Score', nombre: true, rendu: (p) => <strong>{p.score}</strong> },
  { cle: 'reussite', titre: 'Réussite', nombre: true, valeur: (p) => p.bonnesReponses / (p.nombreQuestions || 1),
    rendu: (p) => <BarreReussite bonnes={p.bonnesReponses} total={p.nombreQuestions} /> },
  { cle: 'dureeSecondes', titre: 'Durée', nombre: true, rendu: (p) => formaterDuree(p.dureeSecondes) },
  { cle: 'termineeLe', titre: 'Date', valeur: (p) => new Date(p.termineeLe).getTime(), nombre: true, rendu: (p) => formaterDateCourte(p.termineeLe) },
  { cle: 'correction', titre: '', triable: false, rendu: (p) => <Link to={`/partie/${p.id}/resultat`}>Correction</Link> },
]

function Historique({ donnees, erreur, chargement, recharger }) {
  if (chargement) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />
  if (donnees.length === 0) {
    return <p className="vide">Aucune partie terminée pour l’instant. <Link to="/">Choisir un quiz</Link></p>
  }
  return <TableTriable colonnes={COLONNES} lignes={donnees} triInitial={{ cle: 'termineeLe', sens: 'desc' }} />
}

// Un petit formulaire de profil : envoie, met à jour la session, affiche « Enregistré »
function useModifierProfil() {
  const { connecter } = useSession()
  const envoi = useEnvoi()
  const [succes, setSucces] = useState('')
  async function modifier(corps, message) {
    setSucces('')
    const u = await envoi.envoyer(() => api.patch('/comptes/moi', corps))
    connecter(u)
    setSucces(message)
  }
  return { ...envoi, modifier, succes }
}

function Succes({ texte }) {
  return texte ? <p className="alerte alerte-succes" role="status">{texte}</p> : null
}

function FormulaireInfos() {
  const { utilisateur } = useSession()
  const [pseudo, setPseudo] = useState(utilisateur.pseudo)
  const [avatar, setAvatar] = useState(utilisateur.avatar ?? '')
  const { modifier, envoi, erreur, succes } = useModifierProfil()

  function soumettre(e) {
    e.preventDefault()
    const corps = {}
    if (pseudo !== utilisateur.pseudo) corps.pseudo = pseudo
    if (avatar.trim() !== (utilisateur.avatar ?? '')) corps.avatar = avatar.trim() || null
    if (Object.keys(corps).length === 0) return
    modifier(corps, 'Profil enregistré').catch(() => {})
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>Pseudo et avatar</h3>
      <MessageErreur erreur={erreur} />
      <Succes texte={succes} />
      <Champ label="Pseudo" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_\-]{3,30}" value={pseudo} onChange={(e) => setPseudo(e.target.value)} />
      <Champ label="Avatar (adresse d’une image)" type="url" placeholder="https://…" maxLength={500}
        aide="Une adresse https://. Laissez vide pour retirer l’avatar." value={avatar} onChange={(e) => setAvatar(e.target.value)} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>Enregistrer</button>
    </form>
  )
}

function FormulaireEmail() {
  const [email, setEmail] = useState('')
  const [motDePasseActuel, setMotDePasseActuel] = useState('')
  const { modifier, envoi, erreur, succes } = useModifierProfil()

  function soumettre(e) {
    e.preventDefault()
    modifier({ email, motDePasseActuel }, 'E-mail modifié')
      .then(() => setEmail(''))
      .catch(() => {})
      .finally(() => setMotDePasseActuel(''))
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>Changer d’e-mail</h3>
      <MessageErreur erreur={erreur} />
      <Succes texte={succes} />
      <Champ label="Nouvel e-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Champ label="Mot de passe actuel" type="password" autoComplete="current-password" required value={motDePasseActuel} onChange={(e) => setMotDePasseActuel(e.target.value)} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>Changer l’e-mail</button>
    </form>
  )
}

function FormulaireMotDePasse() {
  const vide = { nouveau: '', confirmation: '', actuel: '' }
  const [form, setForm] = useState(vide)
  const [erreurLocale, setErreurLocale] = useState(null)
  const { modifier, envoi, erreur, succes } = useModifierProfil()
  const changer = (cle) => (e) => setForm({ ...form, [cle]: e.target.value })

  function soumettre(e) {
    e.preventDefault()
    if (form.nouveau !== form.confirmation) {
      setErreurLocale(new Error('Les deux nouveaux mots de passe ne sont pas identiques'))
      return
    }
    setErreurLocale(null)
    modifier({ nouveauMotDePasse: form.nouveau, motDePasseActuel: form.actuel }, 'Mot de passe modifié')
      .catch(() => {})
      .finally(() => setForm(vide))
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <h3>Changer de mot de passe</h3>
      <MessageErreur erreur={erreurLocale ?? erreur} />
      <Succes texte={succes} />
      <Champ label="Nouveau mot de passe" type="password" autoComplete="new-password" required minLength={10} aide="Au moins 10 caractères." value={form.nouveau} onChange={changer('nouveau')} />
      <Champ label="Confirmer" type="password" autoComplete="new-password" required minLength={10} value={form.confirmation} onChange={changer('confirmation')} />
      <Champ label="Mot de passe actuel" type="password" autoComplete="current-password" required value={form.actuel} onChange={changer('actuel')} />
      <button type="submit" className="bouton bouton-pilule" disabled={envoi}>Changer le mot de passe</button>
    </form>
  )
}
