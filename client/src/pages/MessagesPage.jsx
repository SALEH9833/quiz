import { Messagerie } from '../composants/Messagerie.jsx'
import { useSession } from '../session/useSession.js'

// La même messagerie pour l'élève et pour l'équipe ; seule l'explication change
export function MessagesPage() {
  const { utilisateur } = useSession()
  const resume = utilisateur.role === 'JOUEUR'
    ? 'La discussion de votre classe, et vos messages privés avec vos camarades, vos professeurs ou n’importe qui.'
    : utilisateur.role === 'ADMIN'
      ? 'Vos messages privés. Les messages signalés sont dans « Signalements ».'
      : 'La discussion de chacune de vos classes (vous pouvez la fermer), et vos messages privés.'
  return <Messagerie resume={resume} />
}
