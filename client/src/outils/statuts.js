import { t } from './langue.js'
// Les statuts d'un quiz (diagramme d'états docs/uml/etats-quiz.puml), pour l'affichage
export const STATUTS = {
  BROUILLON: { libelle: t('Brouillon privé'), classe: 'statut-brouillon' },
  SOUMIS: { libelle: t('Brouillon privé'), classe: 'statut-brouillon' },   // ancien statut (avant la publication directe)
  PUBLIE: { libelle: t('Publié'), classe: 'statut-publie' },
  REFUSE: { libelle: t('Retiré par l’administration'), classe: 'statut-refuse' },
  ARCHIVE: { libelle: t('Archivé'), classe: 'statut-archive' },
}

export const MODIFIABLES = ['BROUILLON', 'REFUSE'] // RG-04
export const MINIMUM_QUESTIONS = 5 // RG-03

export const TYPES_QUESTION = [
  { valeur: 'QCM_UNIQUE', libelle: t('QCM, une seule bonne réponse') },
  { valeur: 'QCM_MULTIPLE', libelle: t('QCM, plusieurs bonnes réponses') },
  { valeur: 'VRAI_FAUX', libelle: t('Vrai ou faux') },
  { valeur: 'REPONSE_COURTE', libelle: t('Réponse courte (l’élève tape un mot)') },
  { valeur: 'NUMERIQUE', libelle: t('Numérique (l’élève tape un nombre)') },
  { valeur: 'ORDRE', libelle: t('Remettre dans l’ordre') },
  { valeur: 'TROUS', libelle: t('Texte à trous') },
  { valeur: 'SONDAGE', libelle: t('Sondage (pas de bonne réponse, hors score)') },
]

// Les types où l'élève TAPE sa réponse (pas de choix affichés)
export const estTapee = (type) => type === 'REPONSE_COURTE' || type === 'NUMERIQUE'
