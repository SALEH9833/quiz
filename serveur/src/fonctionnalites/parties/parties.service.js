import { randomBytes } from 'node:crypto';
import { transaction } from '../../db.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './parties.depot.js';
import { ABANDON_MINUTES, fermerSessionsAbandonnees } from '../sessions/sessions.depot.js';
import * as direct from '../sessions/direct.js';
import { LONGUEUR_MAX, trouver } from '../../reponseCourte.js';
import { dansLaMarge, lireNombre } from '../../nombre.js';
import { trouJuste, TROUS_MAX } from '../../trous.js';

const POINTS_BONNE_REPONSE = 100;   // RG-10
const BONUS_RAPIDITE_MAX = 50;      // RG-10
const TOLERANCE_RESEAU = 1;         // secondes accordées pour le trajet de la requête
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function identifiant(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(400, '{nom} : identifiant invalide', undefined, { nom });
  return valeur;
}

// La partie d'un joueur appartient à son compte ; celle d'un invité, au navigateur qui a le cookie signé
// Une partie de session appartient toujours au navigateur qui l'a commencée (on la rejoint sans compte)
function verifierAcces(partie, utilisateur, clePartie) {
  const autorise = partie.joueur_id && !partie.session_id
    ? utilisateur?.id === partie.joueur_id
    : clePartie === partie.id;
  if (!autorise) throw new ErreurApi(404, 'Partie introuvable');
}

// ---------- Examens : surveillance ----------

const INCIDENTS = ['ONGLET_CACHE', 'FENETRE_QUITTEE', 'PLEIN_ECRAN_QUITTE', 'AUTRE_ONGLET', 'PAGE_QUITTEE', 'COPIE'];

const exclu = () => new ErreurApi(409,
  'Vous avez été exclu de cet examen : vous avez quitté son interface. Votre professeur a été prévenu.', 'EXCLU');

// Une partie d'examen ne se joue que dans le navigateur qui l'a commencée (cookie « partie »).
// Depuis un autre navigateur : l'élève est exclu, et l'incident est signalé au professeur.
async function surveillerExamen(partie, clePartie) {
  if (!partie.surveillee) return;
  if (partie.exclue_le) throw exclu();
  if (clePartie !== partie.id) {
    await depot.exclurePartie(partie.id, 'AUTRE_NAVIGATEUR');
    throw exclu();
  }
}

// L'image commune du quiz (s'il en a une) accompagne son titre : le joueur la voit au-dessus de chaque question
function infosQuiz(partie) {
  return { id: partie.quiz_id, titre: partie.titre, ...(partie.image ? { image: partie.image } : {}) };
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
  return lancer(quiz, utilisateur?.id ?? null);
}

// Le professeur essaie son quiz (brouillon, examen…) : une partie qui ne compte nulle part
export async function essayer(utilisateur, { quizId } = {}) {
  identifiant(quizId, 'Quiz');
  const quiz = await depot.quizAEssayer(quizId, utilisateur.id);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable, ou sans question');
  return { ...(await lancer(quiz, null, { essai: true })), essai: true };
}

// Crée la partie et envoie la première question : le chrono démarre au même moment
function lancer(quiz, joueurId, session = {}) {
  const quizId = quiz.id;
  return transaction(async (c) => {
    const partieId = await depot.creerPartie({
      quizId,
      joueurId,                                                                // null = invité
      ...session,                                                              // sessionId, participant, appareil
      jetonPartage: randomBytes(16).toString('base64url'),                     // RG-15 : impossible à deviner
    }, c);
    // Session en direct : la question en cours est celle de toute la salle. Arrivé en retard :
    // il rattrape d'abord les questions déjà passées (voir direct.rattrapage)
    if (quiz.direct) return { partieId, quiz: infosQuiz({ quiz_id: quiz.id, ...quiz }), direct: true };
    const question = await depot.questionSuivante(quizId, partieId, c);
    await depot.marquerQuestionEnvoyee(partieId, c);                           // le chrono démarre ICI
    return {
      partieId,
      quiz: infosQuiz({ quiz_id: quiz.id, ...quiz }),
      question,
      tempsRestant: question.temps,                                            // chaque question a son temps
    };
  });
}

// Recharger la page : on retrouve la question en cours, SANS relancer le chrono
// Devoir à la maison : la date limite est passée pendant la partie, elle s'arrête avec le score du moment
const delaiDepasse = () => new ErreurApi(409, 'La date limite du devoir est passée', 'DELAI_DEPASSE');

export async function etat(utilisateur, clePartie, id) {
  const partie = await partieAccessible(utilisateur, clePartie, id);
  if (partie.delai_depasse && !partie.terminee_le) {
    await depot.terminerPartie(partie.id);
    partie.terminee_le = new Date();
  }
  if (partie.terminee_le) {
    return {
      partieId: partie.id, quiz: infosQuiz(partie), score: partie.score, terminee: true, essai: partie.essai,
      exclue: Boolean(partie.exclue_le), question: null, tempsRestant: 0,
    };
  }
  await surveillerExamen(partie, clePartie);
  if (partie.direct) return { partieId: partie.id, quiz: infosQuiz(partie), score: partie.score, terminee: false, direct: true };
  const question = await depot.questionSuivante(partie.quiz_id, partie.id);
  return {
    partieId: partie.id,
    quiz: infosQuiz(partie),
    score: partie.score,
    terminee: false,
    essai: partie.essai,
    question,
    tempsRestant: question ? restant(question.temps, Number(partie.ecoule)) : 0,
  };
}

// reponseIds : les réponses choisies (QCM, vrai ou faux, ordre, sondage) ; texte : le mot tapé (réponse courte,
// numérique) ; textes : un mot par trou (texte à trous)
export async function repondre(utilisateur, clePartie, id, { questionId, reponseIds = [], texte, textes } = {}) {   // BF-P05
  identifiant(id, 'Partie');
  identifiant(questionId, 'Question');
  if (texte !== undefined && (typeof texte !== 'string' || texte.length > LONGUEUR_MAX)) {
    throw new ErreurApi(400, 'texte : {LONGUEUR_MAX} caractères au plus', undefined, { LONGUEUR_MAX });
  }
  // Texte à trous : un mot par trou
  if (textes !== undefined && (!Array.isArray(textes) || textes.length > TROUS_MAX
      || textes.some((t) => typeof t !== 'string' || t.length > LONGUEUR_MAX))) {
    throw new ErreurApi(400, 'textes : {TROUS_MAX} mots au plus, {LONGUEUR_MAX} caractères chacun', undefined, { TROUS_MAX, LONGUEUR_MAX });
  }
  if (!Array.isArray(reponseIds) || reponseIds.length > 6) {
    throw new ErreurApi(400, 'reponseIds : un tableau de 0 à 6 identifiants');
  }
  reponseIds.forEach((r) => identifiant(r, 'Réponse'));
  const choisies = new Set(reponseIds);
  if (choisies.size !== reponseIds.length) {
    throw new ErreurApi(400, "Une réponse ne peut être choisie qu'une fois");
  }

  // Examen : la réponse doit venir du navigateur qui a commencé (sinon exclusion, enregistrée AVANT
  // la transaction pour ne pas être annulée avec elle)
  const avant = await depot.chargerPartie(id);
  if (avant) {
    verifierAcces(avant, utilisateur, clePartie);
    if (!avant.terminee_le) await surveillerExamen(avant, clePartie);
    // En direct, la pause est vérifiée plus loin (un élève qui rattrape continue pendant la pause)
    if (avant.delai_depasse && !avant.terminee_le) {
      await depot.terminerPartie(avant.id);
      throw delaiDepasse();
    }
    if (avant.direct) return repondreDirect(utilisateur, clePartie, id, questionId, reponseIds, texte, textes);
    if (avant.en_pause && !avant.terminee_le) throw new ErreurApi(409, 'Pause : le professeur a arrêté le chrono', 'EN_PAUSE');
  }

  return transaction(async (c) => {
    // FOR UPDATE : deux envois simultanés attendent leur tour, l'un après l'autre
    const partie = await depot.chargerPartie(id, c, { verrouiller: true });
    if (!partie) throw new ErreurApi(404, 'Partie introuvable');
    verifierAcces(partie, utilisateur, clePartie);
    if (partie.exclue_le) throw exclu();
    if (partie.terminee_le) throw new ErreurApi(409, 'Cette partie est terminée');

    const courante = await depot.questionSuivante(partie.quiz_id, partie.id, c);
    if (!courante || courante.id !== questionId) {
      throw new ErreurApi(409, "Ce n'est pas la question en cours");
    }

    const { explication, reponses, marge } = await depot.correction(questionId, c);
    const idsDeLaQuestion = new Set(reponses.map((r) => r.id));
    if (reponseIds.some((r) => !idsDeLaQuestion.has(r))) {
      throw new ErreurApi(400, "Une réponse n'appartient pas à cette question");
    }

    // ---- Le calcul : uniquement côté serveur (RG-10 à RG-13) ----
    const temps = courante.temps;                                              // le temps de CETTE question
    const ecoule = Number(partie.ecoule);
    const horsTemps = ecoule > temps + TOLERANCE_RESEAU;                       // RG-12
    const tempsRestant = horsTemps ? 0 : restant(temps, ecoule);
    const { bonnes, correcte, points, enregistrees, texteSaisi } =
      noterSelonType(courante.type, { reponses, marge, reponseIds, choisies, texte, textes, temps, tempsRestant, horsTemps });

    const score = await depot.enregistrerReponse(
      { partieId: partie.id, questionId, tempsRestant, correcte, points, reponseIds: enregistrees, texteSaisi }, c);

    const suivante = await depot.questionSuivante(partie.quiz_id, partie.id, c);
    if (suivante) await depot.marquerQuestionEnvoyee(partie.id, c);
    else await depot.terminerPartie(partie.id, c);

    // Examen : rien n'est révélé pendant l'épreuve (ni correction, ni points) : les autres
    // élèves ne doivent pas pouvoir récupérer les bonnes réponses
    if (partie.mode === 'EXAMEN') {
      return { questionSuivante: suivante, tempsRestant: suivante ? suivante.temps : 0, terminee: !suivante };
    }

    return {
      correcte,
      horsTemps,
      points,
      score,
      bonnesReponses: bonnes,              // révélées APRÈS la réponse seulement
      ...(['REPONSE_COURTE', 'NUMERIQUE', 'TROUS'].includes(courante.type) ? { reponsesAcceptees: reponses.map((r) => r.texte) } : {}),
      ...(courante.type === 'NUMERIQUE' ? { marge } : {}),
      explication,
      questionSuivante: suivante,
      tempsRestant: suivante ? suivante.temps : 0,
      terminee: !suivante,
    };
  });
}

// RG-11 : toutes les bonnes réponses ET aucune mauvaise, sinon 0 point.
// Le temps ajouté par le professeur ne donne pas plus que le bonus maximal.
function noter(reponses, choisies, temps, tempsRestant, horsTemps) {
  const bonnes = reponses.filter((r) => r.est_correcte).map((r) => r.id);
  const correcte = !horsTemps && choisies.size === bonnes.length && bonnes.every((b) => choisies.has(b));
  return { bonnes, correcte, points: pointsPour(correcte, temps, tempsRestant) };
}

function pointsPour(correcte, temps, tempsRestant) {
  return correcte
    ? POINTS_BONNE_REPONSE + Math.round((BONUS_RAPIDITE_MAX * Math.min(tempsRestant, temps)) / temps)
    : 0;
}

// Réponse courte : juste si le mot tapé correspond à l'une des réponses acceptées.
// On garde le mot tapé, et la réponse acceptée reconnue (pour la répartition des réponses).
function noterCourte(reponses, reponseIds, texte, temps, tempsRestant, horsTemps) {
  if (reponseIds.length > 0) throw new ErreurApi(400, 'Réponse courte : envoyez le texte tapé, pas des réponses');
  const tape = (texte ?? '').trim();
  const reconnue = trouver(reponses, tape);
  const correcte = !horsTemps && Boolean(reconnue);
  return {
    bonnes: reponses.map((r) => r.id),
    correcte,
    points: pointsPour(correcte, temps, tempsRestant),
    enregistrees: reconnue ? [reconnue.id] : [],
    texteSaisi: tape || null,
  };
}

// Numérique : juste si le nombre tapé est à moins de « marge » de la valeur attendue.
// Un texte qui n'est pas un nombre est simplement faux (et gardé tel quel pour la correction).
function noterNumerique(reponses, marge, reponseIds, texte, temps, tempsRestant, horsTemps) {
  if (reponseIds.length > 0) throw new ErreurApi(400, 'Numérique : envoyez le nombre tapé, pas des réponses');
  const tape = (texte ?? '').trim();
  const attendue = reponses[0];
  const correcte = !horsTemps && dansLaMarge(lireNombre(tape), lireNombre(attendue.texte), marge);
  return {
    bonnes: [attendue.id],
    correcte,
    points: pointsPour(correcte, temps, tempsRestant),
    enregistrees: correcte ? [attendue.id] : [],
    texteSaisi: tape || null,
  };
}

// Remettre dans l'ordre : l'élève envoie TOUS les éléments, dans son ordre. Juste si c'est le bon ordre
// en entier (comme le QCM multiple : pas de points partiels). reponses arrive trié dans le bon ordre.
function noterOrdre(reponses, reponseIds, temps, tempsRestant, horsTemps) {
  const bon = reponses.map((r) => r.id);
  const complet = reponseIds.length === bon.length && new Set(reponseIds).size === bon.length;
  if (reponseIds.length > 0 && !complet) throw new ErreurApi(400, 'Remettre dans l’ordre : envoyez tous les éléments, chacun une fois');
  const correcte = !horsTemps && complet && reponseIds.every((id, i) => id === bon[i]);
  return { bonnes: bon, correcte, points: pointsPour(correcte, temps, tempsRestant), enregistrees: reponseIds, texteSaisi: null };
}

// Texte à trous : un mot par trou, dans l'ordre des trous. Juste si TOUS les trous sont justes.
// On garde les mots tapés (en JSON) et les trous trouvés (pour la répartition en direct).
function noterTrous(reponses, reponseIds, textes, temps, tempsRestant, horsTemps) {
  if (reponseIds.length > 0) throw new ErreurApi(400, 'Texte à trous : envoyez les mots tapés, pas des réponses');
  const tapes = textes ?? [];
  if (tapes.length > 0 && tapes.length !== reponses.length) throw new ErreurApi(400, 'Texte à trous : {length} mot(s) attendu(s), un par trou', undefined, { length: reponses.length });
  const justes = reponses.filter((r, i) => trouJuste(r.texte, tapes[i]));
  const correcte = !horsTemps && tapes.length > 0 && justes.length === reponses.length;
  return {
    bonnes: reponses.map((r) => r.id),
    correcte,
    points: pointsPour(correcte, temps, tempsRestant),
    enregistrees: justes.map((r) => r.id),
    texteSaisi: tapes.some((t) => t.trim()) ? JSON.stringify(tapes.map((t) => t.trim())) : null,
  };
}

// Sondage : un seul choix, aucun n'est bon ; hors score (correcte = null, 0 point)
function noterSondage(reponseIds) {
  if (reponseIds.length > 1) throw new ErreurApi(400, 'Sondage : un seul choix');
  return { bonnes: [], correcte: null, points: 0, enregistrees: reponseIds, texteSaisi: null };
}

function noterSelonType(type, { reponses, marge, reponseIds, choisies, texte, textes, temps, tempsRestant, horsTemps }) {
  if (type === 'TROUS') return noterTrous(reponses, reponseIds, textes, temps, tempsRestant, horsTemps);
  if (type === 'SONDAGE') return noterSondage(reponseIds);
  if (type === 'ORDRE') return noterOrdre(reponses, reponseIds, temps, tempsRestant, horsTemps);
  if (type === 'REPONSE_COURTE') return noterCourte(reponses, reponseIds, texte, temps, tempsRestant, horsTemps);
  if (type === 'NUMERIQUE') return noterNumerique(reponses, marge, reponseIds, texte, temps, tempsRestant, horsTemps);
  return { ...noter(reponses, choisies, temps, tempsRestant, horsTemps), enregistrees: reponseIds, texteSaisi: null };
}

// Session en direct : on répond à la question de la salle, tant que son chrono tourne.
// La correction n'est pas renvoyée : toute la salle la découvre en même temps, à la fin de la question.
async function repondreDirect(utilisateur, clePartie, id, questionId, reponseIds, texte, textes) {
  if (reponseIds.length === 0 && !(texte ?? '').trim() && !(textes ?? []).some((t) => t.trim())) throw new ErreurApi(400, 'Choisissez au moins une réponse');
  let rattrape = null;
  const sessionId = await transaction(async (c) => {
    const partie = await depot.chargerPartie(id, c, { verrouiller: true });
    if (!partie) throw new ErreurApi(404, 'Partie introuvable');
    verifierAcces(partie, utilisateur, clePartie);
    if (partie.exclue_le) throw exclu();
    if (partie.terminee_le) throw new ErreurApi(409, 'Cette partie est terminée');

    // Arrivé en retard : d'abord les questions déjà passées, chacune avec son propre chrono
    const m = await direct.rattrapage(c, partie.id);
    if (m) {
      if (m.id !== questionId) throw new ErreurApi(409, 'Ce n’est pas la question à rattraper', 'QUESTION_FINIE');
      const { reponses, marge } = await depot.correction(questionId, c);
      const ids = new Set(reponses.map((r) => r.id));
      if (reponseIds.some((r) => !ids.has(r))) throw new ErreurApi(400, "Une réponse n'appartient pas à cette question");
      const { rows: [q] } = await c.query('SELECT type, temps FROM question WHERE id = $1', [questionId]);
      // Sans chrono : le bonus de rapidité se compte sur le temps prévu de la question
      const temps = m.sans_chrono ? q.temps : m.limite;
      const horsTemps = !m.sans_chrono && m.ecoule > m.limite + TOLERANCE_RESEAU;
      const tempsRestant = horsTemps ? 0 : Math.max(0, Math.floor(temps - m.ecoule));
      const { correcte, points, enregistrees, texteSaisi } = noterSelonType(q.type,
        { reponses, marge, reponseIds, choisies: new Set(reponseIds), texte, textes, temps, tempsRestant, horsTemps });
      const score = await depot.enregistrerReponse({ partieId: partie.id, questionId, tempsRestant, correcte, points, reponseIds: enregistrees, texteSaisi }, c);
      rattrape = { enregistree: true, rattrapage: true, correcte, points, score };
      return partie.session_id;
    }
    if (partie.en_pause) throw new ErreurApi(409, 'Pause : le professeur a arrêté le chrono', 'EN_PAUSE');

    const q = await direct.questionEnCours(c, partie.session_id);
    if (q?.en_pause_le) throw new ErreurApi(409, 'Pause : le professeur a arrêté le chrono', 'EN_PAUSE');
    if (!q || q.direct_phase !== 'QUESTION' || q.question_id !== questionId) {
      throw new ErreurApi(409, 'Cette question est terminée', 'QUESTION_FINIE');
    }
    const { reponses, marge } = await depot.correction(questionId, c);
    const idsDeLaQuestion = new Set(reponses.map((r) => r.id));
    if (reponseIds.some((r) => !idsDeLaQuestion.has(r))) {
      throw new ErreurApi(400, "Une réponse n'appartient pas à cette question");
    }
    const reste = Number(q.restant);
    const horsTemps = reste < -TOLERANCE_RESEAU;
    const tempsRestant = horsTemps ? 0 : Math.max(0, Math.floor(reste));
    const { correcte, points, enregistrees, texteSaisi } = noterSelonType(q.type,
      { reponses, marge, reponseIds, choisies: new Set(reponseIds), texte, textes, temps: q.temps, tempsRestant, horsTemps });
    try {
      await depot.enregistrerReponse({ partieId: partie.id, questionId, tempsRestant, correcte, points, reponseIds: enregistrees, texteSaisi }, c);
    } catch (err) {
      if (err.code === '23505') throw new ErreurApi(409, 'Vous avez déjà répondu à cette question', 'DEJA_REPONDU');
      throw err;
    }
    return partie.session_id;
  });
  await direct.avancer(sessionId, { toutDeSuite: true });   // tout le monde a répondu : la correction s'affiche
  return rattrape ?? { enregistree: true };
}

export async function resultat(utilisateur, clePartie, id) {                   // BF-P06
  const partie = await partieAccessible(utilisateur, clePartie, id);
  if (!partie.terminee_le) {
    throw new ErreurApi(409, "La partie n'est pas terminée : la correction reste cachée");
  }
  const questions = await depot.detailPartie(partie.id);
  // La note : les points des questions justes, sur le barème du quiz
  const pointsObtenus = questions.reduce((t, q) => t + (q.correcte ? q.bareme : 0), 0);
  const pointsTotal = await depot.pointsDuQuiz(partie.quiz_id);
  if (partie.mode === 'EXAMEN') {
    // Le résultat d'un examen : le score, sans la correction ni le lien de partage
    return {
      partieId: partie.id,
      quizId: partie.quiz_id,
      quiz: partie.titre,
      examen: true,
      exclue: Boolean(partie.exclue_le),
      score: partie.score,
      dureeSecondes: partie.duree_secondes,
      bonnesReponses: questions.filter((q) => q.correcte).length,
      nombreQuestions: questions.filter((q) => q.correcte !== null).length,     // un sondage ne compte pas
      pointsObtenus,
      pointsTotal,
      jetonPartage: null,
      questions: [],
    };
  }
  return {
    partieId: partie.id,
    quizId: partie.quiz_id,
    quiz: partie.titre,
    score: partie.score,
    dureeSecondes: partie.duree_secondes,
    bonnesReponses: questions.filter((q) => q.correcte).length,
    nombreQuestions: questions.filter((q) => q.correcte !== null).length,       // un sondage ne compte pas
    pointsObtenus,
    pointsTotal,
    essai: partie.essai,
    jetonPartage: partie.essai ? null : partie.jeton_partage,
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

// ---------- Examens : commencer, signaler un écart ----------

const MESSAGE_DEJA_PASSE = 'Vous avez déjà passé cet examen. Seul votre professeur peut vous autoriser à recommencer.';

export async function demarrerExamen(utilisateur, clePartie, { quizId } = {}) {
  if (!utilisateur) throw new ErreurApi(401, 'Connexion requise');
  identifiant(quizId, 'Examen');
  const examen = await depot.examenDeLEleve(quizId, utilisateur.id);
  // 404 : un examen auquel on n'est pas inscrit n'existe pas pour nous
  if (!examen) throw new ErreurApi(404, 'Examen introuvable');
  if (examen.statut !== 'PUBLIE') throw new ErreurApi(409, 'Cet examen n’est pas ouvert');

  // Une partie déjà en cours : l'élève a rechargé la page, ou ouvert l'examen ailleurs
  const enCours = examen.parties.find((p) => !p.terminee_le);
  if (enCours) {
    await depot.exclurePartie(enCours.id, clePartie === enCours.id ? 'PAGE_QUITTEE' : 'AUTRE_NAVIGATEUR');
    throw exclu();
  }
  if (examen.parties.length >= examen.tentatives) throw new ErreurApi(409, MESSAGE_DEJA_PASSE, 'DEJA_PASSE');
  return lancer(examen, utilisateur.id);
}

// Le navigateur de l'élève signale un écart : exclusion immédiate
export async function signalerIncident(utilisateur, clePartie, id, { type } = {}) {
  identifiant(id, 'Partie');
  if (!INCIDENTS.includes(type)) throw new ErreurApi(400, 'Type : {v1}', undefined, { v1: INCIDENTS.join(', ') });
  const partie = await depot.chargerPartie(id);
  const proprietaire = partie && (partie.session_id ? clePartie === partie.id : partie.joueur_id === utilisateur?.id);
  // Examen ou session surveillée : un écart exclut. Session libre : le professeur est seulement alerté.
  // Une tentative de copie n'exclut jamais, elle est notée. Une partie hors session et hors examen n'est pas surveillée.
  if (!partie || !proprietaire || (!partie.surveillee && !partie.session_id)) throw new ErreurApi(404, 'Partie introuvable');
  // En direct, sans question à laquelle répondre (en attendant la suite, en pause, déjà répondu) : éteindre
  // son téléphone ou changer d'application n'est pas de la triche. On ignore.
  if (partie.direct && type !== 'COPIE' && !partie.terminee_le && !(await direct.questionOuverte(partie.id))) {
    return { exclue: Boolean(partie.exclue_le), ignore: true };
  }
  if (partie.surveillee && type !== 'COPIE') {
    if (partie.session_id) return ecartEnSession(partie, type);
    const exclue = await depot.exclurePartie(id, type);
    return { exclue: exclue || Boolean(partie.exclue_le) };
  }
  await depot.noterAlerte(id, type);
  return { exclue: Boolean(partie.exclue_le) };
}

// Session surveillée : le professeur a choisi 0, 1 ou 2 avertissements avant l'exclusion.
// Un même départ déclenche souvent plusieurs événements (onglet caché, plein écran quitté…) : les écarts
// à moins de 5 s d'intervalle comptent pour un seul. Après un retour accepté, le prochain écart exclut.
async function ecartEnSession(partie, type) {
  if (partie.exclue_le) return { exclue: true };
  if (partie.terminee_le) return { exclue: false };
  const { nombre, recent } = await depot.ecarts(partie.id);
  if (recent) return { exclue: false, ignore: true };
  const tolerance = partie.retour_decision === 'ACCEPTE' ? 0 : (partie.avertissements ?? 0);
  if (nombre >= tolerance) {
    await depot.exclurePartie(partie.id, type);
    return { exclue: true };
  }
  await depot.noterAlerte(partie.id, type);
  return { exclue: false, avertissement: nombre + 1, restants: tolerance - nombre - 1 };
}

// ---------- Sessions en direct : rejoindre avec un code, sans compte ----------

const APPAREILS = ['ORDINATEUR', 'TABLETTE', 'TELEPHONE'];
const LIBELLES_APPAREILS = { ORDINATEUR: 'ordinateur', TABLETTE: 'tablette', TELEPHONE: 'téléphone' };
// Un nom : lettres (accents compris), chiffres, espaces, . _ ' -, mais il commence par une lettre ou un chiffre
// (un nom « =… » ou « -… » serait dangereux dans un export CSV)
const NOM = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{1,29}$/u;

// Le type d'appareil, d'après le navigateur. L'iPad se présente comme un Mac : seul le navigateur
// (écran tactile) peut le dire, on accepte donc « TABLETTE » envoyé par la page dans ce cas précis.
export function typeAppareil(userAgent = '', annonce) {
  const ua = String(userAgent);
  let type = 'ORDINATEUR';
  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) type = 'TABLETTE';
  else if (/Mobi|iPhone|iPod|Android|Windows Phone/i.test(ua)) type = 'TELEPHONE';
  if (type === 'ORDINATEUR' && /Macintosh/i.test(ua) && annonce === 'TABLETTE') type = 'TABLETTE';
  return type;
}

// Ce qu'un participant voit de la session (jamais rien sur les autres, sauf leurs noms)
function infos(s) {
  return {
    code: s.code, titre: s.titre, hote: s.hote, examen: s.examen, sansCorrection: Boolean(s.sans_correction),
    nombreQuestions: s.nombre_questions, dureeTotale: s.duree_totale, direct: s.ordre_aleatoire === false,
    surveillee: s.surveillee, appareils: s.appareils, lancee: Boolean(s.lancee_le),
    // Après le lancement : on entre en demandant l'accès au professeur (sauf retardataires acceptés d'office)
    demandeAcces: Boolean(s.lancee_le) && !s.retardataires && !s.devoir,
    // Devoir à la maison : à faire quand on veut, avant la date limite (null : sans date limite)
    devoir: Boolean(s.devoir), echeance: s.devoir ? s.echeance ?? null : null, delaiDepasse: Boolean(s.delai_depasse),
    classe: s.classe ?? null,                  // un devoir de classe : seulement ses élèves, connectés
  };
}

export async function infosSession(code) {
  if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)) throw new ErreurApi(404, 'Aucune session ouverte avec ce code');
  const session = await depot.trouverSessionOuverte(code);
  if (!session) throw new ErreurApi(404, 'Aucune session ouverte avec ce code');
  return infos(session);
}

// 1. Rejoindre : le participant entre dans la salle d'attente (pas encore de partie, pas de chrono)
export async function rejoindreSession({ code, participant, appareil } = {}, userAgent, participantActuel = null) {
  await infosSession(code);
  const session = await depot.trouverSessionOuverte(code);
  if (session.classe_id) {
    throw new ErreurApi(403, 'Ce devoir est réservé à la classe « {classe} » : connectez-vous et ouvrez-le depuis « Mes devoirs »', 'DEVOIR_DE_CLASSE', { classe: session.classe });
  }
  if (session.delai_depasse) throw delaiDepasse();
  // Ce navigateur est déjà dans cette session (même exclu) : on ne revient pas sous un autre nom
  const deja = participantActuel ? await depot.chargerParticipant(participantActuel) : null;
  if (deja && deja.session_id === session.id) {
    throw new ErreurApi(409, 'Vous êtes déjà dans cette session sous le nom « {nom} »', 'DEJA_DANS_LA_SESSION', { nom: deja.nom });
  }
  // Le test a commencé : on entre en demandant l'accès au professeur (sauf s'il accepte tous les retardataires)
  const demande = Boolean(session.lancee_le) && !session.retardataires && !session.devoir;
  const nom = typeof participant === 'string' ? participant.trim().replace(/\s+/g, ' ') : '';
  if (!NOM.test(nom)) {
    throw new ErreurApi(400, 'Votre nom : 2 à 30 caractères, en commençant par une lettre ou un chiffre');
  }
  const type = typeAppareil(userAgent, APPAREILS.includes(appareil) ? appareil : undefined);
  if (!session.appareils.includes(type)) {
    const permis = session.appareils.map((a) => LIBELLES_APPAREILS[a]).join(' ou ');
    throw new ErreurApi(403, 'Cette session se passe sur {permis}. Vous êtes sur {v1}.', 'APPAREIL_INTERDIT', { permis, v1: LIBELLES_APPAREILS[type] });
  }
  const participantId = await depot.creerParticipant(session.id, nom, type, demande);
  if (!participantId) throw new ErreurApi(409, 'Ce nom est déjà utilisé dans la session : ajoutez une initiale', 'NOM_PRIS');
  return { participantId, nom, session: infos(session), acces: demande ? 'EN_ATTENTE' : null };
}

// Un devoir ne se ferme pas quand le professeur s'en va : les élèves le font chez eux, quand ils veulent
const abandonnee = (s) => s.ouverte && !s.devoir && s.hote_vu_le && Date.now() - new Date(s.hote_vu_le).getTime() > ABANDON_MINUTES * 60_000;

async function participantConnu(participantId) {
  if (!participantId) throw new ErreurApi(404, 'Vous ne participez à aucune session', 'RETIRE');
  let p = await depot.chargerParticipant(participantId);
  // Retiré par le professeur (ou session supprimée) : la ligne n'existe plus
  if (!p) throw new ErreurApi(404, 'Le professeur vous a retiré de la session', 'RETIRE');
  // Le professeur a quitté la session depuis plus de 2 minutes : elle se ferme
  if (abandonnee(p) && await fermerSessionsAbandonnees(p.session_id)) p = await depot.chargerParticipant(participantId);
  return p;
}

// 2. Attendre : le participant interroge régulièrement ; il voit les noms des autres et le lancement
export const REACTIONS = ['coucou', 'feu', 'rire', 'cool', 'bravo', 'fete'];

export async function etatParticipant(participantId) {
  const p = await participantConnu(participantId);
  await depot.signeDeVie(p.id);
  let statut = 'ATTENTE';
  if (p.lancee_le) statut = 'LANCEE';
  if (!p.ouverte) statut = 'FERMEE';
  const fini = Boolean(p.terminee_le);
  // Pendant son test, un participant ne voit pas les scores des autres ; une fois fini (ou exclu), il suit la salle
  const voitScores = fini || statut === 'FERMEE';
  const salle = await depot.salle(p.session_id);
  return {
    statut,
    pause: Boolean(p.en_pause_le) && statut === 'LANCEE',
    appareilAutorise: p.appareils.includes(p.appareil),
    appareil: p.appareil,
    retour: p.retour_demande_le ? (p.retour_decision ?? 'EN_ATTENTE') : null,
    acces: p.acces ?? null,                 // EN_ATTENTE : demande envoyée au professeur ; REFUSE : refusé
    nom: p.nom,
    avatar: p.avatar,
    session: infos(p),
    participants: salle.map((x) => (voitScores ? x : { nom: x.nom, avatar: x.avatar, reaction: x.reaction, reactionLe: x.reaction_le })),
    partieId: p.partie_id,
    partieTerminee: fini,
    exclu: Boolean(p.exclue_le),
    raison: p.exclue_le ? p.dernier_incident : null,
    score: p.score ?? 0,
  };
}

// Toutes les 3 s pendant le test : « je suis toujours là ». En retour, le temps restant de sa question
// (le professeur a pu ajouter +10 s) : le navigateur recale son chrono.
export async function pouls(participantId) {
  if (!participantId) throw new ErreurApi(404, 'Vous ne participez à aucune session', 'RETIRE');
  let p = await depot.pouls(participantId);
  if (!p) throw new ErreurApi(404, 'Le professeur vous a retiré de la session', 'RETIRE');
  if (abandonnee(p) && await fermerSessionsAbandonnees(p.session_id)) p = await depot.pouls(participantId);
  const partie = p.partie;
  const enCours = partie && !partie.terminee_le && partie.ecoule !== null && !partie.direct;
  const question = enCours ? await depot.questionSuivante(partie.quiz_id, partie.id) : null;
  return {
    statut: !p.ouverte ? 'FERMEE' : p.lancee_le ? 'LANCEE' : 'ATTENTE',
    pause: Boolean(p.en_pause_le),
    tempsAjoute: p.temps_ajoute,
    tempsAjouteLe: p.temps_ajoute_le,
    echeance: p.devoir ? p.echeance ?? null : null,
    delaiDepasse: Boolean(p.delai_depasse),
    partie: enCours
      ? { position: partie.repondues + 1, tempsRestant: question ? restant(question.temps, Number(partie.ecoule)) : 0 }
      : null,
  };
}

// Un élève exclu demande à revenir (une seule fois) : le professeur accepte ou refuse
export async function demanderRetour(participantId) {
  const p = await participantConnu(participantId);
  if (!(await depot.demanderRetour(p.id))) {
    throw new ErreurApi(409, 'Demande impossible : vous n’êtes pas exclu, la session est terminée, ou vous l’avez déjà demandé');
  }
}

export async function changerAvatar(participantId, { avatar } = {}) {
  if (!Number.isInteger(avatar) || avatar < 0 || avatar > 9999) throw new ErreurApi(400, 'avatar : un entier de 0 à 9999');
  await participantConnu(participantId);
  if (!(await depot.changerAvatar(participantId, avatar))) {
    throw new ErreurApi(409, 'Le test a commencé : le personnage ne change plus', 'DEJA_COMMENCE');
  }
}

export async function reagir(participantId, { reaction } = {}) {
  if (!REACTIONS.includes(reaction)) throw new ErreurApi(400, 'reaction : une parmi {v1}', undefined, { v1: REACTIONS.join(', ') });
  const p = await participantConnu(participantId);
  if (!p.ouverte) throw new ErreurApi(409, 'Cette session est terminée', 'FERMEE');
  await depot.reagir(participantId, reaction);
}

// 3. Commencer : seulement après le lancement par le professeur. Le chrono démarre à ce moment-là.
export async function commencerSession(utilisateur, participantId, clePartie) {
  const p = await participantConnu(participantId);
  if (!p.ouverte) throw new ErreurApi(409, 'Cette session est terminée', 'FERMEE');
  if (!p.lancee_le) throw new ErreurApi(409, 'Le professeur n’a pas encore lancé le test', 'ATTENTE');
  if (p.acces === 'EN_ATTENTE') throw new ErreurApi(409, 'Le professeur n’a pas encore accepté votre demande', 'ACCES_EN_ATTENTE');
  if (p.acces === 'REFUSE') throw new ErreurApi(403, 'Le professeur n’a pas accepté votre demande', 'ACCES_REFUSE');
  if (p.delai_depasse && !p.partie_id) throw delaiDepasse();
  if (!p.appareils.includes(p.appareil)) {
    const permis = p.appareils.map((a) => LIBELLES_APPAREILS[a]).join(' ou ');
    throw new ErreurApi(403, 'Le professeur a changé les appareils : cette session se passe maintenant sur {permis}. Vous êtes sur {v1}.', 'APPAREIL_INTERDIT', { permis, v1: LIBELLES_APPAREILS[p.appareil] });
  }

  if (p.partie_id) {
    if (p.terminee_le) throw new ErreurApi(409, 'Vous avez déjà terminé ce test', 'DEJA_PASSE');
    // Une partie en cours : page rechargée (ou ouverte ailleurs). Depuis un autre navigateur : impossible
    // (exclusion si la session est surveillée). Surveillée : recharger compte comme un écart (avec les
    // avertissements choisis), sauf juste après un retour accepté par le professeur.
    if (clePartie !== p.partie_id) {
      if (p.surveillee) {
        await depot.exclurePartie(p.partie_id, 'AUTRE_NAVIGATEUR');
        throw exclu();
      }
      throw new ErreurApi(409, 'Ce test a été commencé dans un autre navigateur', 'AUTRE_NAVIGATEUR');
    }
    // En direct, recharger la page sans question ouverte (téléphone éteint en attendant la suite) n'est pas un écart
    const ouverte = p.ordre_aleatoire !== false || await direct.questionOuverte(p.partie_id);
    if (p.surveillee && ouverte && !(await depot.consommerReprise(p.id))) {
      const r = await ecartEnSession(await depot.chargerPartie(p.partie_id), 'PAGE_QUITTEE');
      if (r.exclue) throw exclu();
    }
    return { ...(await etat(utilisateur, clePartie, p.partie_id)), reprise: true };
  }

  const partie = await lancer(
    { id: p.quiz_id, titre: p.titre, image: p.image, direct: p.ordre_aleatoire === false },
    utilisateur?.id ?? null,
    { sessionId: p.session_id, participant: p.nom, appareil: p.appareil },
  );
  await depot.lierPartie(p.id, partie.partieId);
  return partie;
}

// Session en direct : l'élève interroge chaque seconde. Le déroulé avance (si c'est l'heure), puis il reçoit
// la question de la salle, la correction ou le classement selon l'étape.
export async function etatDirect(participantId) {
  const p = await participantConnu(participantId);
  await depot.signeDeVie(p.id);
  if (p.ordre_aleatoire !== false) throw new ErreurApi(404, 'Cette session n’est pas en direct');
  await direct.avancer(p.session_id);
  const s = await depot.chargerParticipant(p.id);
  const statut = !s.ouverte ? 'FERMEE' : s.lancee_le ? 'LANCEE' : 'ATTENTE';
  const vue = statut === 'LANCEE' ? await direct.etat(p.session_id, { partieId: s.partie_id }) : null;
  const rattrapage = statut === 'LANCEE' && s.partie_id ? await questionARattraper(s.partie_id, s.quiz_id) : null;
  const score = rattrapage ? (await depot.chargerPartie(s.partie_id)).score : s.score;
  return { statut, exclu: Boolean(s.exclue_le), score: score ?? 0, direct: vue, rattrapage };
}

// Arrivé en retard : la question déjà passée qu'il joue maintenant (sans les bonnes réponses), et son chrono
async function questionARattraper(partieId, quizId) {
  const m = await transaction((c) => direct.rattrapage(c, partieId));
  if (!m) return null;
  const question = await depot.questionSuivante(quizId, partieId);     // en direct : la plus ancienne sans réponse
  if (!question || question.id !== m.id) return null;
  return {
    question: { ...question, position: undefined, nombreQuestions: undefined },
    rang: m.ordre,
    tempsRestant: m.restant === null ? null : Math.floor(m.restant),
    temps: m.sans_chrono ? null : m.limite,
    reste: m.reste,
  };
}
