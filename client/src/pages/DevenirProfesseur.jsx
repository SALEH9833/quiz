import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { PageAcces } from '../composants/PageAcces.jsx'
import { Champ } from '../composants/Champ.jsx'
import { ZoneTexte } from '../composants/ZoneTexte.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { accueilEspace, estEquipe } from '../outils/espace.js'
import { formaterDate } from '../outils/format.js'

const AVANTAGES_PROF = [
  ['quiz', 'Créer vos quiz, ou les importer depuis Excel'],
  ['examen', 'Faire passer des examens surveillés'],
  ['direct', 'Lancer des sessions en direct avec un QR code'],
  ['rapport', 'Suivre les résultats et les exporter'],
]
const VIDE = { pseudo: '', email: '', motDePasse: '', confirmation: '', etablissement: '', matiere: '', message: '', lien: '' }

// La porte des professeurs : un compte est créé tout de suite, l'admin donne ensuite les droits de professeur
export function DevenirProfesseur() {
  const { utilisateur } = useSession()
  return (
    <PageAcces titre="Compte professeur" titreAvantages="Avec un compte professeur" avantages={AVANTAGES_PROF}>
      {utilisateur === undefined ? <Chargement />
        : estEquipe(utilisateur) ? <DejaProfesseur utilisateur={utilisateur} />
        : utilisateur ? <DemandeDuJoueur />
        : <Formulaire avecCompte />}
    </PageAcces>
  )
}

function DejaProfesseur({ utilisateur }) {
  return (
    <div className="carte formulaire">
      <p>Votre compte a déjà les droits de professeur.</p>
      <Link to={accueilEspace(utilisateur)} className="bouton bouton-pilule bouton-citron bouton-plein">Aller à mon espace</Link>
    </div>
  )
}

// Un joueur connecté : sa dernière demande, ou le formulaire
function DemandeDuJoueur() {
  const { donnees: demande, chargement, erreur, recharger } = useApi('/professeurs/demandes/moi')
  if (chargement && demande === undefined) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />
  if (demande?.statut === 'EN_ATTENTE') return <EnAttente demande={demande} />
  if (demande?.statut === 'ACCEPTEE') {
    return (
      <div className="carte formulaire">
        <p>Votre demande est acceptée. Rechargez la page pour ouvrir votre espace professeur.</p>
        <a href="/createur" className="bouton bouton-pilule bouton-citron bouton-plein">Ouvrir mon espace professeur</a>
      </div>
    )
  }
  return (
    <>
      {demande?.statut === 'REFUSEE' && (
        <div className="carte demande-refusee" role="status">
          <strong>Votre demande du {formaterDate(demande.creeLe)} n’a pas été acceptée.</strong>
          <span>Motif : {demande.motifRefus}</span>
          <span className="aide">Vous pouvez en déposer une nouvelle ci-dessous.</span>
        </div>
      )}
      <Formulaire envoyee={recharger} />
    </>
  )
}

function EnAttente({ demande }) {
  return (
    <div className="carte formulaire demande-attente" role="status">
      <span className="badge statut-soumis">En attente</span>
      <p>Votre demande du {formaterDate(demande.creeLe)} ({demande.etablissement}, {demande.matiere}) est en cours d’examen.</p>
      <p className="aide">Vous recevrez un e-mail dès qu’elle sera traitée. En attendant, vous pouvez jouer aux quiz avec votre compte.</p>
      <Link to="/" className="bouton bouton-pilule bouton-plein">Jouer un quiz</Link>
    </div>
  )
}

function Formulaire({ avecCompte = false, envoyee }) {
  const { connecter } = useSession()
  const [form, setForm] = useState(VIDE)
  const [erreurLocale, setErreurLocale] = useState(null)
  const [deposee, setDeposee] = useState(null)
  const { envoyer, envoi, erreur } = useEnvoi()
  const modifier = (cle) => (e) => setForm({ ...form, [cle]: e.target.value })

  async function soumettre(e) {
    e.preventDefault()
    if (avecCompte && form.motDePasse !== form.confirmation) {
      setErreurLocale(new Error('Les deux mots de passe ne sont pas identiques'))
      return
    }
    setErreurLocale(null)
    const corps = { ...form }
    delete corps.confirmation
    if (!avecCompte) { delete corps.pseudo; delete corps.email; delete corps.motDePasse }
    try {
      const r = await envoyer(() => api.post('/professeurs/demandes', corps))
      if (avecCompte) { connecter(r.utilisateur); setDeposee(r.demande) } else envoyee?.()
    } catch {
      // affichée par <MessageErreur>
    }
  }

  if (deposee) return <EnAttente demande={deposee} />

  return (
    <>
      <form className="carte formulaire" onSubmit={soumettre}>
        <MessageErreur erreur={erreurLocale ?? erreur} />
        {avecCompte && (
          <fieldset className="groupe-champs">
            <legend>Votre compte</legend>
            <Champ label="Pseudo" autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]{3,30}"
              aide="3 à 30 caractères : lettres, chiffres ou _." value={form.pseudo} onChange={modifier('pseudo')} />
            <Champ label="E-mail" type="email" autoComplete="email" required maxLength={255}
              aide="La réponse à votre demande arrivera ici." value={form.email} onChange={modifier('email')} />
            <Champ label="Mot de passe" type="password" autoComplete="new-password" required minLength={10}
              aide="Au moins 10 caractères." value={form.motDePasse} onChange={modifier('motDePasse')} />
            <Champ label="Confirmer le mot de passe" type="password" autoComplete="new-password" required minLength={10}
              value={form.confirmation} onChange={modifier('confirmation')} />
          </fieldset>
        )}
        <fieldset className="groupe-champs">
          <legend>Votre enseignement</legend>
          <Champ label="Établissement" required minLength={2} maxLength={150} placeholder="Ex. EST Safi, lycée Al Khansaa"
            value={form.etablissement} onChange={modifier('etablissement')} />
          <Champ label="Matière enseignée" required minLength={2} maxLength={100} placeholder="Ex. Développement web, mathématiques"
            value={form.matiere} onChange={modifier('matiere')} />
          <ZoneTexte label="Votre message" required minLength={10} maxLength={1000} rows={4}
            aide="Pourquoi souhaitez-vous un compte professeur ? (10 caractères au moins)"
            value={form.message} onChange={modifier('message')} />
          <Champ label="Lien de preuve (facultatif)" type="url" maxLength={500} pattern="https://.*" placeholder="https://"
            aide="Votre page LinkedIn ou la page de votre établissement." value={form.lien} onChange={modifier('lien')} />
        </fieldset>
        <button type="submit" className="bouton bouton-pilule bouton-citron bouton-plein" disabled={envoi}>
          {envoi ? 'Envoi…' : 'Envoyer ma demande'}
        </button>
      </form>
      {avecCompte && <p className="acces-bas">Vous avez déjà un compte ? <Link to="/connexion?retour=/devenir-professeur">Connectez-vous</Link>, puis revenez ici.</p>}
    </>
  )
}
