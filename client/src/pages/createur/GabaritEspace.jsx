import { useLocation } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { GabaritLateral, Groupe, Lien } from '../../composants/GabaritLateral.jsx'
import { accueilEspace } from '../../outils/espace.js'

// L'espace de l'équipe (créateurs et admins) : rien du site public
export function GabaritEspace() {
  const { utilisateur } = useSession()
  const { pathname, search } = useLocation()
  const admin = utilisateur.role === 'ADMIN'
  return (
    <GabaritLateral accueil={accueilEspace(utilisateur)} lienCompte="/compte" lienSite>
      {/* key : les compteurs (demandes, avis, signalements) se rechargent à chaque changement de page */}
      {admin && <Administration key={pathname} />}
      <Groupe titre="Création">
        <Lien to="/createur" icone="quiz" fin>Mes quiz</Lien>
        <Lien to="/createur/nouveau" icone="plus">Nouveau quiz</Lien>
        <LienExamens key={pathname} />
        <Lien to="/createur/sessions" icone="direct">Sessions en direct</Lien>
        <Lien to="/createur/classes" icone="utilisateurs">Mes classes</Lien>
        <LienMessages key={`m${pathname}${search}`} />
        <Lien to="/createur/categories" icone="etiquette">Catégories</Lien>
        <Lien to="/createur/rapports" icone="rapport">Rapports</Lien>
        <Lien to="/createur/cours" icone="guide">Mes cours</Lien>
        <Lien to="/createur/profil" icone="utilisateur">Profil public</Lien>
        <Lien to="/createur/abonnements" icone="utilisateurs">Abonnements</Lien>
        <Lien to="/createur/guide" icone="guide">Guide du professeur</Lien>
      </Groupe>
    </GabaritLateral>
  )
}

// Le compteur : les messages non lus (élèves, administration)
function LienMessages() {
  const { donnees } = useApi('/messages/compteurs')
  return <Lien to="/createur/messages" icone="courriel" compteur={donnees?.messages}>Messages</Lien>
}

// Le compteur : les écarts d'élèves que le professeur n'a pas encore vus
function LienExamens() {
  const examens = useApi('/createur/examens')
  const nouveaux = examens.donnees?.reduce((t, x) => t + x.incidentsNonVus, 0)
  return <Lien to="/createur/examens" icone="examen" compteur={nouveaux}>Examens</Lien>
}

function Administration() {
  const { utilisateur } = useSession()
  const demandes = useApi('/admin/demandes-professeur')
  const avis = useApi('/admin/avis')
  const signalements = useApi('/admin/signalements')
  return (
    <Groupe titre="Administration">
      {!utilisateur.deuxFacteursActif && <Lien to="/compte" icone="cle">Activer la double authentification</Lien>}
      <Lien to="/admin" icone="tableau" fin>Tableau de bord</Lien>
      <Lien to="/admin/quiz" icone="bouclier">Quiz publiés</Lien>
      <Lien to="/admin/demandes" icone="verifie" compteur={demandes.donnees?.length}>Demandes prof</Lien>
      <Lien to="/admin/utilisateurs" icone="utilisateurs">Utilisateurs</Lien>
      <Lien to="/admin/parties" icone="liste">Scores</Lien>
      <Lien to="/admin/annonces" icone="annonce">Annonces</Lien>
      <Lien to="/admin/avis" icone="note" compteur={avis.donnees?.filter((a) => !a.vu).length}>Avis</Lien>
      <Lien to="/admin/signalements" icone="alerte" compteur={signalements.donnees?.filter((s) => !s.traite).length}>Signalements</Lien>
      <Lien to="/admin/securite" icone="bouclier">Sécurité</Lien>
    </Groupe>
  )
}
