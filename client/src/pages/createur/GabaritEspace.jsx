import { useLocation } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { GabaritLateral, Groupe, Lien } from '../../composants/GabaritLateral.jsx'
import { accueilEspace } from '../../outils/espace.js'
import { t } from '../../outils/langue.js'

// L'espace de l'équipe (créateurs et admins) : rien du site public
export function GabaritEspace() {
  const { utilisateur } = useSession()
  const { pathname, search } = useLocation()
  const admin = utilisateur.role === 'ADMIN'
  return (
    <GabaritLateral accueil={accueilEspace(utilisateur)} lienCompte="/compte" lienSite>
      {/* key : les compteurs (demandes, avis, signalements) se rechargent à chaque changement de page */}
      {admin && <Administration key={pathname} />}
      <Groupe titre={t('Création')}>
        <Lien to="/createur" icone="quiz" fin>{t('Mes quiz')}</Lien>
        <Lien to="/createur/nouveau" icone="plus">{t('Nouveau quiz')}</Lien>
        <LienExamens key={pathname} />
        <Lien to="/createur/sessions" icone="direct">{t('Sessions en direct')}</Lien>
        <Lien to="/createur/classes" icone="utilisateurs">{t('Mes classes')}</Lien>
        <LienMessages key={`m${pathname}${search}`} />
        <Lien to="/createur/categories" icone="etiquette">{t('Catégories')}</Lien>
        <Lien to="/createur/rapports" icone="rapport">{t('Rapports')}</Lien>
        <Lien to="/createur/cours" icone="guide">{t('Mes cours')}</Lien>
        <Lien to="/createur/profil" icone="utilisateur">{t('Profil public')}</Lien>
        <Lien to="/createur/abonnements" icone="utilisateurs">{t('Abonnements')}</Lien>
        <Lien to="/createur/guide" icone="guide">{t('Guide du professeur')}</Lien>
      </Groupe>
    </GabaritLateral>
  )
}

// Le compteur : les messages non lus (élèves, administration)
function LienMessages() {
  const { donnees } = useApi('/messages/compteurs')
  return <Lien to="/createur/messages" icone="courriel" compteur={donnees?.messages}>{t('Messages')}</Lien>
}

// Le compteur : les écarts d'élèves que le professeur n'a pas encore vus
function LienExamens() {
  const examens = useApi('/createur/examens')
  const nouveaux = examens.donnees?.reduce((total, x) => total + x.incidentsNonVus, 0)
  return <Lien to="/createur/examens" icone="examen" compteur={nouveaux}>{t('Examens')}</Lien>
}

function Administration() {
  const { utilisateur } = useSession()
  const demandes = useApi('/admin/demandes-professeur')
  const avis = useApi('/admin/avis')
  const signalements = useApi('/admin/signalements')
  return (
    <Groupe titre={t('Administration')}>
      {!utilisateur.deuxFacteursActif && <Lien to="/compte" icone="cle">{t('Activer la double authentification')}</Lien>}
      <Lien to="/admin" icone="tableau" fin>{t('Tableau de bord')}</Lien>
      <Lien to="/admin/quiz" icone="bouclier">{t('Quiz publiés')}</Lien>
      <Lien to="/admin/demandes" icone="verifie" compteur={demandes.donnees?.length}>{t('Demandes prof')}</Lien>
      <Lien to="/admin/utilisateurs" icone="utilisateurs">{t('Utilisateurs')}</Lien>
      <Lien to="/admin/parties" icone="liste">{t('Scores')}</Lien>
      <Lien to="/admin/annonces" icone="annonce">{t('Annonces')}</Lien>
      <Lien to="/admin/avis" icone="note" compteur={avis.donnees?.filter((a) => !a.vu).length}>{t('Avis')}</Lien>
      <Lien to="/admin/signalements" icone="alerte" compteur={signalements.donnees?.filter((s) => !s.traite).length}>{t('Signalements')}</Lien>
      <Lien to="/admin/securite" icone="bouclier">{t('Sécurité')}</Lien>
    </Groupe>
  )
}
