import { api } from '../api.js'
import { t } from './langue.js'

// Ce que fait le bouton principal à cette étape (le même dans la barre de commandes et au clavier)
export function etapesDirect(direct, session, agir) {
  const { phase } = direct
  const suivante = () => agir(() => api.post(`/createur/sessions/${session.id}/suivante`))
  // Piloté, correction affichée : passer directement à la question suivante, sans le classement
  const sauterClassement = () => agir(() => api.post(`/createur/sessions/${session.id}/suivante`, { sauterClassement: true }))
  const pilotageCorrection = phase === 'CORRECTION' && direct.pilote
  const fin = direct.derniere ? t('Terminer : podium final') : t('Question suivante')
  return {
    principal: phase === 'QUESTION'
      ? { libelle: t('Afficher la réponse'), icone: 'juste', agir: suivante }
      : { libelle: fin, icone: 'fleche', agir: pilotageCorrection ? sauterClassement : suivante },
    // Piloté, correction affichée : on peut aussi montrer le classement avant la suite
    classement: pilotageCorrection ? { libelle: t('Afficher le classement'), icone: 'trophee', agir: suivante } : null,
  }
}

