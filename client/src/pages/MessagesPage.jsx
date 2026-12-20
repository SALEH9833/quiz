import { Messagerie } from '../composants/Messagerie.jsx'
import { useSession } from '../session/useSession.js'

// La même messagerie pour l'élève et pour l'équipe ; seule l'explication change
export function MessagesPage() {
  const { utilisateur } = useSession()
  const resume = utilisateur.role === 'JOUEUR'
    ? 'Écrivez aux professeurs de vos classes, et retrouvez leurs réponses.'
    : utilisateur.role === 'ADMIN'
      ? 'Les messages des professeurs à l’administration.'
      : 'Les messages de vos élèves, et l’administration.'
  return <Messagerie resume={resume} />
}
