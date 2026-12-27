import { t } from './langue.js'

// Qui est derrière le site : un seul endroit à modifier (page d'accueil, À propos, pied de page)
export const AUTEUR = {
  nom: 'Saleh Mahamat Saleh',
  marque: 'YümmaDev',
  role: t('Étudiant en Bachelor en Technologie, option Ingénierie des Systèmes d’Information et Réseaux (ISIR), à l’École Supérieure de Technologie de Safi (EST Safi), Université Cadi Ayyad, développeur web et créateur de contenu éducatif'),
  ecole: 'École Supérieure de Technologie de Safi (EST Safi), Université Cadi Ayyad',
  // Photo : déposer le fichier dans client/public/images/saleh.jpg (carrée, 600 x 600 environ).
  // Sans fichier, les initiales s'affichent à la place.
  photo: '/images/saleh.jpg',
}

export const RESEAUX = [
  { nom: 'TikTok', compte: '@yummadev', lien: 'https://www.tiktok.com/@yummadev', icone: 'tiktok' },
  { nom: 'Instagram', compte: '@yummadev', lien: 'https://www.instagram.com/yummadev', icone: 'instagram' },
  { nom: 'LinkedIn', compte: 'Saleh Mahamat', lien: 'https://www.linkedin.com/in/saleh-mahamat-1bb8632b0', icone: 'linkedin' },
  { nom: 'GitHub', compte: 'SALEH9833', lien: 'https://github.com/SALEH9833', icone: 'github' },
  { nom: 'Facebook', compte: 'YümmaDev', lien: 'https://www.facebook.com/share/1Fh5NnieQb/', icone: 'facebook' },
]

// L'adresse de contact (elle arrive dans la boîte de l'auteur)
export const COURRIEL = { adresse: 'contact@yummadev.com', lien: 'mailto:contact@yummadev.com' }

export const WHATSAPP = { numero: '+235 60 93 57 74', lien: 'https://wa.me/23560935774' }
