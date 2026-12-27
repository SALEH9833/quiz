import { useState } from 'react'
import { api, parametres } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useDelai } from '../../hooks/useDelai.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { useSession } from '../../session/useSession.js'
import { Avatar } from '../../composants/Avatar.jsx'
import { ChampRecherche, Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { Pagination } from '../../composants/Pagination.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { copierTexte } from '../../outils/pressePapiers.js'
import { LOCALE } from '../../outils/langue.js'

const ROLES = [
  { valeur: 'JOUEUR', libelle: 'Joueur' },
  { valeur: 'CREATEUR', libelle: 'Créateur' },
  { valeur: 'ADMIN', libelle: 'Admin' },
]
const FILTRES = [{ valeur: '', libelle: 'Tous' }, { valeur: 'JOUEUR', libelle: 'Joueurs' }, { valeur: 'CREATEUR', libelle: 'Créateurs' }, { valeur: 'ADMIN', libelle: 'Admins' }]

// BF-A04 : créer un compte, promouvoir un joueur en créateur, désactiver un compte (RG-17)
export function Utilisateurs() {
  const { utilisateur: moi } = useSession()
  const [recherche, setRecherche] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const q = useDelai(recherche.trim(), 300)
  const liste = useApi(`/admin/utilisateurs${parametres({ q, role, page: page > 1 ? page : '' })}`)
  const action = useEnvoi()
  const [lien, setLien] = useState(null)          // { titre, lien, expireLe, copie }
  const [creation, setCreation] = useState(false)

  // Mot de passe oublié : l'admin crée un lien (24 h, usage unique) et le transmet lui-même à la personne
  function lienReinitialisation(u) {
    if (!window.confirm(`Créer un lien de réinitialisation du mot de passe pour ${u.pseudo} ? Ses sessions ouvertes seront déconnectées quand il l’utilisera.`)) return
    action.envoyer(() => api.post(`/admin/utilisateurs/${u.id}/reinitialisation`))
      .then((r) => setLien({ titre: `Lien de réinitialisation pour ${u.pseudo}`, ...r, copie: false })).catch(() => {})
  }
  function copierLien() {
    copierTexte(lien.lien).then(() => setLien({ ...lien, copie: true })).catch(() => {})
  }

  // Définitif : le compte et ses parties disparaissent. Un auteur de quiz se désactive plutôt (le serveur refuse).
  function supprimer(u) {
    const saisie = window.prompt(`Supprimer définitivement le compte ${u.pseudo} et toutes ses parties ? Cette action ne peut pas être annulée.\n\nTapez le pseudo pour confirmer :`)
    if (saisie === null) return
    if (saisie.trim() !== u.pseudo) { window.alert('Le pseudo ne correspond pas : rien n’a été supprimé.'); return }
    action.envoyer(() => api.supprimer(`/admin/utilisateurs/${u.id}`)).then(liste.recharger).catch(() => {})
  }

  function modifier(u, corps) {
    if (corps.actif === false && !window.confirm(`Désactiver le compte de ${u.pseudo} ? Il sera déconnecté immédiatement.`)) return
    if (corps.role === 'ADMIN' && !window.confirm(`Donner tous les droits d’administration à ${u.pseudo} ?`)) return
    action.envoyer(() => api.patch(`/admin/utilisateurs/${u.id}`, corps)).then(liste.recharger).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre="Utilisateurs" resume="Créez un compte (élève, professeur ou administrateur), changez le rôle d’un compte, désactivez-le, supprimez-le, ou créez un lien pour qu’il choisisse un nouveau mot de passe.">
        {!creation && <button type="button" className="bouton bouton-pilule bouton-citron" onClick={() => { setCreation(true); setLien(null) }}>Créer un compte</button>}
      </EnTetePage>
      {creation && (
        <NouveauCompte fermer={() => setCreation(false)}
          cree={(r) => { setCreation(false); setLien({ titre: `Compte ${r.utilisateur.pseudo} créé : un e-mail d’activation lui a été envoyé`, lien: r.lien, expireLe: r.expireLe, copie: false }); liste.recharger() }} />
      )}
      <div className="barre-outils">
        <ChampRecherche valeur={recherche} placeholder="Pseudo ou e-mail" changer={(v) => { setRecherche(v); setPage(1) }} />
        <Segments libelle="Filtrer par rôle" valeur={role} options={FILTRES} changer={(r) => { setRole(r); setPage(1) }} />
        {liste.donnees && <span className="liste-compte">{pluriel(liste.donnees.total, 'compte')}</span>}
      </div>

      {lien && (
        <div className="carte lien-reinit" role="status">
          <strong>{lien.titre}</strong>
          <span className="aide">Valable jusqu’au {new Date(lien.expireLe).toLocaleString(LOCALE, { dateStyle: 'short', timeStyle: 'short' })}, une seule fois. Transmettez-le à la personne, à elle seule.</span>
          <div className="lien-reinit-ligne">
            <input readOnly value={lien.lien} aria-label="Lien de réinitialisation" onFocus={(e) => e.target.select()} />
            <button type="button" className="bouton bouton-petit" onClick={copierLien}>{lien.copie ? 'Copié' : 'Copier'}</button>
            <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setLien(null)}>Fermer</button>
          </div>
        </div>
      )}
      <MessageErreur erreur={action.erreur ?? liste.erreur} reessayer={liste.erreur ? liste.recharger : undefined} />
      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees?.utilisateurs.length === 0 && <EtatVide icone="recherche" titre="Aucun compte ne correspond" texte="Modifiez la recherche ou le filtre." />}
      {liste.donnees?.utilisateurs.length > 0 && (
        <>
          <ul className="grille-cartes">
            {liste.donnees.utilisateurs.map((u) => {
              const soiMeme = u.id === moi.id
              return (
                <li key={u.id} className={`carte-element${u.actif ? '' : ' inactif'}`}>
                  <div className="carte-element-haut">
                    <Avatar utilisateur={u} />
                    <div className="carte-element-titre">
                      <strong>{u.pseudo}{soiMeme && ' (vous)'}</strong>
                      <small>{u.email}</small>
                    </div>
                    {!u.actif && <span className="badge statut-refuse">Désactivé</span>}
                  </div>
                  <div className="carte-element-meta">
                    <span>Inscrit le {formaterDateCourte(u.creeLe)}</span>
                    <span>{pluriel(u.nombreQuiz, 'quiz')}</span>
                    <span>{pluriel(u.nombreParties, 'partie')}</span>
                  </div>
                  <div className="carte-actions">
                    <select className="select-petit" aria-label={`Rôle de ${u.pseudo}`} value={u.role} disabled={soiMeme || action.envoi}
                      onChange={(e) => modifier(u, { role: e.target.value })}>
                      {ROLES.map((r) => <option key={r.valeur} value={r.valeur}>{r.libelle}</option>)}
                    </select>
                    <button type="button" className={`bouton bouton-lien${u.actif ? ' danger' : ''}`} disabled={soiMeme || action.envoi}
                      onClick={() => modifier(u, { actif: !u.actif })}>
                      {u.actif ? 'Désactiver' : 'Réactiver'}
                    </button>
                    {u.actif && !soiMeme && (
                      <button type="button" className="bouton bouton-lien" disabled={action.envoi} onClick={() => lienReinitialisation(u)}>
                        Mot de passe oublié
                      </button>
                    )}
                    {!soiMeme && u.nombreQuiz === 0 && (
                      <button type="button" className="bouton bouton-lien danger" disabled={action.envoi} onClick={() => supprimer(u)}>
                        Supprimer
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          <Pagination page={liste.donnees.page} pages={liste.donnees.pages} changer={setPage} />
        </>
      )}
    </>
  )
}

// Un compte créé par l'administration : la personne reçoit un e-mail pour choisir son mot de passe (7 jours).
// Le lien est aussi montré ici, si l'e-mail n'arrive pas.
function NouveauCompte({ fermer, cree }) {
  const [champs, setChamps] = useState({ pseudo: '', email: '', role: 'CREATEUR' })
  const { envoyer, envoi, erreur } = useEnvoi()
  const changer = (nom) => (e) => setChamps({ ...champs, [nom]: e.target.value })
  function soumettre(e) {
    e.preventDefault()
    envoyer(() => api.post('/admin/utilisateurs', champs)).then(cree).catch(() => {})
  }
  return (
    <form className="carte formulaire nouveau-compte" onSubmit={soumettre}>
      <h2>Nouveau compte</h2>
      <div className="formulaire-grille">
        <label className="champ">
          <span>Pseudo</span>
          <input required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" value={champs.pseudo} onChange={changer('pseudo')} autoFocus />
          <small className="aide">3 à 30 caractères : lettres, chiffres ou _</small>
        </label>
        <label className="champ">
          <span>Adresse e-mail</span>
          <input type="email" required maxLength={255} value={champs.email} onChange={changer('email')} />
        </label>
        <label className="champ">
          <span>Rôle</span>
          <select value={champs.role} onChange={changer('role')}>
            <option value="CREATEUR">Professeur</option>
            <option value="JOUEUR">Élève ou joueur</option>
            <option value="ADMIN">Administrateur</option>
          </select>
        </label>
      </div>
      <p className="aide">Personne ne connaît le mot de passe : la personne reçoit un e-mail pour activer son compte et choisir le sien (lien valable 7 jours).</p>
      <MessageErreur erreur={erreur} />
      <div className="actions-gauche">
        <button type="submit" className="bouton bouton-pilule" disabled={envoi}>Créer le compte</button>
        <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={fermer}>Annuler</button>
      </div>
    </form>
  )
}
