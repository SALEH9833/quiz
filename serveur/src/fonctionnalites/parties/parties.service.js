import { randomBytes } from 'node:crypto';
import { transaction } from '../../db.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './parties.depot.js';

const POINTS_BONNE_REPONSE = 100;   // RG-10
const BONUS_RAPIDITE_MAX = 50;      // RG-10
const TOLERANCE_RESEAU = 1;         // secondes accordées pour le trajet de la requête
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function identifiant(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(400, `${nom} : identifiant invalide`);
  return valeur;
}

// La partie d'un joueur appartient à son compte ; celle d'un invité, au navigateur qui a le cookie signé
function verifierAcces(partie, utilisateur, clePartie) {
  const autorise = partie.joueur_id
    ? utilisateur?.id === partie.joueur_id
    : clePartie === partie.id;
  if (!autorise) throw new ErreurApi(404, 'Partie introuvable');
}

function infosQuiz(partie) {
  return { id: partie.quiz_id, titre: partie.titre, tempsParQuestion: partie.temps_par_question };
}

function restant(temps, ecoule) {
  return Math.max(0, Math.floor(temps - ecoule));
}

async function partieAccessible(utilisateur, clePartie, id) {
  identifiant(id, 'Partie');
  const partie = await depot.chargerPartie(id);
  if (!partie) throw new ErreurApi(404, 'Partie introuvable');
  verifierAcces(partie, utilisateur, clePartie);
  return partie;
}

export async function demarrer(utilisateur, { quizId } = {}) {                 // BF-P04
  identifiant(quizId, 'Quiz');
  const quiz = await depot.trouverQuizJouable(quizId);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');

  return transaction(async (c) => {
    const partieId = await depot.creerPartie({
      quizId,
      joueurId: utilisateur?.id ?? null,                                       // null = invité
      jetonPartage: randomBytes(16).toString('base64url'),                     // RG-15 : impossible à deviner
    }, c);
    const question = await depot.questionSuivante(quizId, partieId, c);
    await depot.marquerQuestionEnvoyee(partieId, c);                           // le chrono démarre ICI
    return {
      partieId,
      quiz: { id: quiz.id, titre: quiz.titre, tempsParQuestion: quiz.temps_par_question },
      question,
      tempsRestant: quiz.temps_par_question,
    };
  });
}

// Recharger la page : on retrouve la question en cours, SANS relancer le chrono
export async function etat(utilisateur, clePartie, id) {
  const partie = await partieAccessible(utilisateur, clePartie, id);
  if (partie.terminee_le) {
    return { partieId: partie.id, quiz: infosQuiz(partie), score: partie.score, terminee: true, question: null, tempsRestant: 0 };
  }
  return {
    partieId: partie.id,
    quiz: infosQuiz(partie),
    score: partie.score,
    terminee: false,
    question: await depot.questionSuivante(partie.quiz_id, partie.id),
    tempsRestant: restant(partie.temps_par_question, Number(partie.ecoule)),
  };
}

export async function repondre(utilisateur, clePartie, id, { questionId, reponseIds } = {}) {   // BF-P05
  identifiant(id, 'Partie');
  identifiant(questionId, 'Question');
  if (!Array.isArray(reponseIds) || reponseIds.length > 6) {
    throw new ErreurApi(400, 'reponseIds : un tableau de 0 à 6 identifiants');
  }
  reponseIds.forEach((r) => identifiant(r, 'Réponse'));
  const choisies = new Set(reponseIds);
  if (choisies.size !== reponseIds.length) {
    throw new ErreurApi(400, "Une réponse ne peut être choisie qu'une fois");
  }

  return transaction(async (c) => {
    // FOR UPDATE : deux envois simultanés attendent leur tour, l'un après l'autre
    const partie = await depot.chargerPartie(id, c, { verrouiller: true });
    if (!partie) throw new ErreurApi(404, 'Partie introuvable');
    verifierAcces(partie, utilisateur, clePartie);
    if (partie.terminee_le) throw new ErreurApi(409, 'Cette partie est terminée');

    const courante = await depot.questionSuivante(partie.quiz_id, partie.id, c);
    if (!courante || courante.id !== questionId) {
      throw new ErreurApi(409, "Ce n'est pas la question en cours");
    }

    const { explication, reponses } = await depot.correction(questionId, c);
    const idsDeLaQuestion = new Set(reponses.map((r) => r.id));
    if (reponseIds.some((r) => !idsDeLaQuestion.has(r))) {
      throw new ErreurApi(400, "Une réponse n'appartient pas à cette question");
    }

    // ---- Le calcul : uniquement côté serveur (RG-10 à RG-13) ----
    const bonnes = reponses.filter((r) => r.est_correcte).map((r) => r.id);
    const temps = partie.temps_par_question;
    const ecoule = Number(partie.ecoule);
    const horsTemps = ecoule > temps + TOLERANCE_RESEAU;                       // RG-12
    const tempsRestant = horsTemps ? 0 : restant(temps, ecoule);
    // RG-11 : toutes les bonnes réponses ET aucune mauvaise, sinon 0 point
    const correcte = !horsTemps
      && choisies.size === bonnes.length
      && bonnes.every((b) => choisies.has(b));
    const points = correcte
      ? POINTS_BONNE_REPONSE + Math.round((BONUS_RAPIDITE_MAX * tempsRestant) / temps)
      : 0;

    const score = await depot.enregistrerReponse(
      { partieId: partie.id, questionId, tempsRestant, correcte, points, reponseIds }, c);

    const suivante = await depot.questionSuivante(partie.quiz_id, partie.id, c);
    if (suivante) await depot.marquerQuestionEnvoyee(partie.id, c);
    else await depot.terminerPartie(partie.id, c);

    return {
      correcte,
      horsTemps,
      points,
      score,
      bonnesReponses: bonnes,              // révélées APRÈS la réponse seulement
      explication,
      questionSuivante: suivante,
      tempsRestant: suivante ? temps : 0,
      terminee: !suivante,
    };
  });
}

export async function resultat(utilisateur, clePartie, id) {                   // BF-P06
  const partie = await partieAccessible(utilisateur, clePartie, id);
  if (!partie.terminee_le) {
    throw new ErreurApi(409, "La partie n'est pas terminée : la correction reste cachée");
  }
  const questions = await depot.detailPartie(partie.id);
  return {
    partieId: partie.id,
    quizId: partie.quiz_id,
    quiz: partie.titre,
    score: partie.score,
    dureeSecondes: partie.duree_secondes,
    bonnesReponses: questions.filter((q) => q.correcte).length,
    nombreQuestions: questions.length,
    jetonPartage: partie.jeton_partage,
    questions,
  };
}

export async function partage(jeton) {                                        // BF-P07, RG-15
  if (typeof jeton !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(jeton)) {
    throw new ErreurApi(404, 'Partage introuvable');
  }
  const resultatPublic = await depot.trouverPartage(jeton);
  if (!resultatPublic) throw new ErreurApi(404, 'Partage introuvable');
  return resultatPublic;
}

export async function classement(quizId) {                                    // BF-P08, RG-14
  identifiant(quizId, 'Quiz');
  const quiz = await depot.trouverQuizJouable(quizId);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');
  const lignes = await depot.classementQuiz(quizId);
  return { quiz: quiz.titre, classement: lignes.map((l, i) => ({ rang: i + 1, ...l })) };
}
export async function classementGeneral() {                                   // BF-P08
  const lignes = await depot.classementGeneral();
  return lignes.map((l, i) => ({ rang: i + 1, ...l }));
}
