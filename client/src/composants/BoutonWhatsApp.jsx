import { useLocation } from 'react-router'
import { WHATSAPP } from '../outils/auteur.js'
import { IconeReseau } from './Reseaux.jsx'
import { t } from '../outils/langue.js'

// Bouton flottant en bas à droite : écrire sur WhatsApp. Seulement sur l'accueil (ailleurs il gêne :
// pendant un quiz, un cours, dans l'espace du professeur…) ; le lien WhatsApp reste dans le pied de page.
export function BoutonWhatsApp() {
  const { pathname } = useLocation()
  if (pathname !== '/') return null
  return (
    <a className="whatsapp-flottant" href={`${WHATSAPP.lien}?text=${encodeURIComponent(t('Bonjour, je vous écris depuis le site de quiz.'))}`}
      target="_blank" rel="noopener noreferrer" aria-label={t('Nous écrire sur WhatsApp')}>
      <IconeReseau nom="whatsapp" taille={28} />
      <span className="whatsapp-bulle">{t('Une question ? Écrivez-moi')}</span>
    </a>
  )
}
