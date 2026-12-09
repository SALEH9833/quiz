import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './admin.depot.js';
import { listerQuestionsAvecReponses } from '../quiz/quiz.depot.js';

const STATUTS = ['BROUILLON', 'SOUMIS', 'PUBLIE', 'REFUSE', 'ARCHIVE'];
const MINIMUM_QUESTIONS = 5;

// Le diagramme d'états-transitions (docs/uml/etats-quiz.puml), traduit en code
const TRANSITIONS = {
  valider:   { de: ['SOUMIS'],    vers: 'PUBLIE' },
  refuser:   { de: ['SOUMIS'],    vers: 'REFUSE' },
  publier:   { de: ['BROUILLON'], vers: 'PUBLIE' },     // RG-05 : ses propres quiz seulement
  depublier: { de: ['PUBLIE'],    vers: 'BROUILLON' },
  archiver:  { de: ['PUBLIE'],    vers: 'ARCHIVE' },
};

export function listerQuiz(statut) {
  if (statut !== undefined && !STATUTS.includes(statut)) {
    throw new ErreurApi(400, `Statut : ${STATUTS.join(', ')}`);
  }
  return depot.listerQuiz(statut ?? null);
}

export async function obtenirQuiz(id) {
  const quiz = await depot.trouverQuiz(id);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');
  quiz.questions = await listerQuestionsAvecReponses(id);   // l'admin relit tout, bonnes réponses comprises
  return quiz;
}

export async function deciderQuiz(admin, id, { decision, motif } = {}) {      // BF-A01, BF-A02
  // Object.hasOwn : "constructor" ou "toString" ne doivent pas passer pour des décisions
  if (typeof decision !== 'string' || !Object.hasOwn(TRANSITIONS, decision)) {
    throw new ErreurApi(400, `Décision : ${Object.keys(TRANSITIONS).join(', ')}`);
  }
  const transition = TRANSITIONS[decision];

  const quiz = await depot.trouverQuiz(id);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');

  if (decision === 'publier' && quiz.createur_id !== admin.id) {
    throw new ErreurApi(403, 'Publication directe réservée à vos propres quiz (RG-05)');
  }
  if (!transition.de.includes(quiz.statut)) {
    throw new ErreurApi(409, `Impossible de « ${decision} » un quiz ${quiz.statut} (RG-01)`);
  }
  if (transition.vers === 'PUBLIE' && quiz.nombre_questions < MINIMUM_QUESTIONS) {
    throw new ErreurApi(409, `Il faut au moins ${MINIMUM_QUESTIONS} questions (RG-03)`);
  }

  let motifPropre = null;
  if (decision === 'refuser') {
    if (typeof motif !== 'string' || motif.trim().length < 5 || motif.trim().length > 500) {
      throw new ErreurApi(400, 'Un refus exige un motif de 5 à 500 caractères (BF-A01)');
    }
    motifPropre = motif.trim();
  }

  const misAJour = await depot.changerStatut(id, transition.de, transition.vers, motifPropre);
  if (!misAJour) throw new ErreurApi(409, 'Le quiz a changé entre-temps : rechargez la page');
  return misAJour;
}