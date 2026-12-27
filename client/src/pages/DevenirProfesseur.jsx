import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useSession } from '../session/useSession.js'
import { PageAcces } from '../composants/PageAcces.jsx'
import { AVANTAGES_PROF } from '../outils/avantages.js'
import { Champ } from '../composants/Champ.jsx'
import { ZoneTexte } from '../composants/ZoneTexte.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { accueilEspace, estEleve, estEquipe } from '../outils/espace.js'
import { formaterDate } from '../outils/format.js'
import { t } from '../outils/langue.js'

const VIDE = { pseudo: '', email: '', etablissement: '', matiere: '', message: '', lien: '' }

// La porte des professeurs : une demande, et rien d'autre. Le compte est créé quand l'admin accepte,
// et un e-mail envoie le lien pour confirmer que c'est bien lui et choisir son mot de passe.
export function DevenirProfesseur() {
  const { utilisateur } = useSession()
  return (
    <PageAcces titre={t('Compte professeur')} titreAvantages={t('Avec un compte professeur')} avantages={AVANTAGES_PROF}>
      {utilisateur === undefined ? <Chargement />
        : estEquipe(utilisateur) ? <DejaProfesseur utilisateur={utilisateur} />
        : estEleve(utilisateur) ? <p className="alerte alerte-info">{t('Vous êtes élève de la classe «')}{' '}{utilisateur.classe.nom}{' '}{t('». Ce sont les administrateurs du site qui désignent les professeurs : si vous enseignez, écrivez-leur depuis la page Contact.')}</p>
        : utilisateur ? <DemandeDuJoueur utilisateur={utilisateur} />
        : <Formulaire />}
    </PageAcces>
  )
}

function DejaProfesseur({ utilisateur }) {
  return (
    <div className="carte formulaire">
      <p>{t('Votre compte a déjà les droits de professeur.')}</p>
      <Link to={accueilEspace(utilisateur)} className="bouton bouton-pilule bouton-citron bouton-plein">{t('Aller à mon espace')}</Link>
    </div>
  )
}

// Un joueur connecté : sa dernière demande, ou le formulaire (son compte deviendra professeur, il n'en aura qu'un)
function DemandeDuJoueur({ utilisateur }) {
  const { donnees: demande, chargement, erreur, recharger } = useApi('/professeurs/demandes/moi')
  if (chargement && demande === undefined) return <Chargement />
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />
  if (demande?.statut === 'EN_ATTENTE') return <Envoyee demande={demande} />
  if (demande?.statut === 'ACCEPTEE') {
    return (
      <div className="carte formulaire">
        <p>{t('Votre demande est acceptée : votre compte est maintenant un compte professeur.')}</p>
        <a href="/createur" className="bouton bouton-pilule bouton-citron bouton-plein">{t('Ouvrir mon espace professeur')}</a>
      </div>
    )
  }
  return (
    <>
      {demande?.statut === 'REFUSEE' && (
        <div className="carte demande-refusee" role="status">
          <strong>{t('Votre demande du')}{' '}{formaterDate(demande.creeLe)}{' '}{t('n’a pas été acceptée.')}</strong>
          <span>{t('Motif :')}{' '}{demande.motifRefus}</span>
          <span className="aide">{t('Vous pouvez en déposer une nouvelle ci-dessous.')}</span>
        </div>
      )}
      <Formulaire compte={utilisateur} envoyee={recharger} />
    </>
  )
}

function Envoyee({ demande }) {
  return (
    <div className="carte formulaire demande-attente" role="status">
      <span className="badge statut-soumis">{t('Demande envoyée')}</span>
      <p>{t('Votre demande du')}{' '}{formaterDate(demande.creeLe)} ({demande.etablissement}, {demande.matiere}{t(') est en cours d’examen.')}</p>
      <p className="aide">{t('Un e-mail vous sera envoyé à')}{' '}<strong>{demande.email}</strong>{' '}{t('dès qu’elle sera traitée. Acceptée, il contiendra le lien pour confirmer que c’est bien vous et choisir votre mot de passe.')}</p>
      <Link to="/" className="bouton bouton-pilule bouton-plein">{t('Retour à l’accueil')}</Link>
    </div>
  )
}

function Formulaire({ compte, envoyee }) {
  const [form, setForm] = useState(VIDE)
  const [deposee, setDeposee] = useState(null)
  const { envoyer, envoi, erreur } = useEnvoi()
  const modifier = (cle) => (e) => setForm({ ...form, [cle]: e.target.value })

  async function soumettre(e) {
    e.preventDefault()
    const corps = { ...form }
    if (compte) { delete corps.pseudo; delete corps.email }
    try {
      const demande = await envoyer(() => api.post('/professeurs/demandes', corps))
      if (compte) envoyee?.()
      else setDeposee(demande)
    } catch {
      // affichée par <MessageErreur>
    }
  }

  if (deposee) return <Envoyee demande={deposee} />

  return (
    <>
      <form className="carte formulaire" onSubmit={soumettre}>
        <MessageErreur erreur={erreur} />
        {compte ? (
          <p className="aide">{t('La demande porte sur votre compte')}{' '}<strong>{compte.pseudo}</strong> ({compte.email}{t(') : accepté, il devient professeur.')}</p>
        ) : (
          <fieldset className="groupe-champs">
            <legend>{t('Vous')}</legend>
            <Champ label={t('Pseudo souhaité')} autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]{3,30}"
              aide={t('3 à 30 caractères : lettres, chiffres ou _.')} value={form.pseudo} onChange={modifier('pseudo')} />
            <Champ label={t('E-mail')} type="email" autoComplete="email" required maxLength={255}
              aide={t('La réponse, et le lien pour activer votre compte, arriveront ici.')} value={form.email} onChange={modifier('email')} />
          </fieldset>
        )}
        <fieldset className="groupe-champs">
          <legend>{t('Votre enseignement')}</legend>
          <Champ label={t('Établissement')} required minLength={2} maxLength={150} placeholder={t('Ex. EST Safi, lycée Al Khansaa')}
            value={form.etablissement} onChange={modifier('etablissement')} />
          <Champ label={t('Matière enseignée')} required minLength={2} maxLength={100} placeholder={t('Ex. Développement web, mathématiques')}
            value={form.matiere} onChange={modifier('matiere')} />
          <ZoneTexte label={t('Votre message')} required minLength={10} maxLength={1000} rows={4}
            aide={t('Pourquoi souhaitez-vous un compte professeur ? (10 caractères au moins)')}
            value={form.message} onChange={modifier('message')} />
          <Champ label={t('Lien de preuve (facultatif)')} type="url" maxLength={500} pattern="https://.*" placeholder={t('https://')}
            aide={t('Votre page LinkedIn ou la page de votre établissement.')} value={form.lien} onChange={modifier('lien')} />
        </fieldset>
        <button type="submit" className="bouton bouton-pilule bouton-citron bouton-plein" disabled={envoi}>
          {envoi ? t('Envoi…') : t('Envoyer ma demande')}
        </button>
      </form>
      {!compte && <p className="acces-bas">{t('Vous jouez déjà avec un compte ?')}{' '}<Link to="/connexion?retour=/devenir-professeur">{t('Connectez-vous')}</Link>{' '}{t(': il deviendra votre compte professeur.')}</p>}
    </>
  )
}
