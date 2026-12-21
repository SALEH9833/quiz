import { nombreEnAttente } from '../professeurs/professeurs.service.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './admin.depot.js';
import { lireFiltres } from '../parties/filtres.js';
import { prevenirAbonnes } from '../profils/profils.js';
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
  // Un nouveau quiz public : ses abonnés le reçoivent par e-mail (sans attendre, un échec ne bloque rien)
  if (transition.vers === 'PUBLIE' && quiz.statut !== 'PUBLIE') {
    prevenirAbonnes(id).catch((err) => console.error('Abonnés non prévenus :', err.message));
  }
  return misAJour;
}

// ---------- Catégories (BF-A03) ----------

export async function creerCategorie({ nom } = {}) {
  const propre = typeof nom === 'string' ? nom.trim() : '';
  if (propre.length < 2 || propre.length > 50) {
    throw new ErreurApi(400, 'Nom de catégorie : de 2 à 50 caractères');
  }
  try {
    return await depot.creerCategorie(propre);
  } catch (err) {
    if (err.code === '23505') throw new ErreurApi(409, 'Cette catégorie existe déjà');
    throw err;
  }
}

export async function supprimerCategorie(id) {
  let supprimee;
  try {
    supprimee = await depot.supprimerCategorie(id);
  } catch (err) {
    if (err.code === '23503') throw new ErreurApi(409, 'Catégorie utilisée par des quiz : suppression impossible');
    throw err;
  }
  if (!supprimee) throw new ErreurApi(404, 'Catégorie introuvable');
}

// ---------- Utilisateurs (BF-A04) ----------

const ROLES = ['JOUEUR', 'CREATEUR', 'ADMIN'];
const PAR_PAGE = 20;

function parametre(valeur, nom) {
  if (valeur === undefined || valeur === '') return null;
  if (typeof valeur !== 'string') throw new ErreurApi(400, `Le paramètre ${nom} ne doit apparaître qu'une fois`);
  return valeur;
}

export async function listerUtilisateurs(query) {
  const role = parametre(query.role, 'role');
  const q = parametre(query.q, 'q');
  const page = Number(parametre(query.page, 'page') ?? '1');
  if (role !== null && !ROLES.includes(role)) throw new ErreurApi(400, `Rôle : ${ROLES.join(', ')}`);
  if (q !== null && q.length > 100) throw new ErreurApi(400, 'Recherche : 100 caractères au maximum');
  if (!Number.isInteger(page) || page < 1 || page > 1000) throw new ErreurApi(400, 'Page : un entier de 1 à 1000');

  const recherche = q === null || q.trim() === '' ? null : q.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
  const { utilisateurs, total } = await depot.listerUtilisateurs({
    role, recherche, limite: PAR_PAGE, decalage: (page - 1) * PAR_PAGE,
  });
  return { utilisateurs, page, parPage: PAR_PAGE, total, pages: Math.ceil(total / PAR_PAGE) };
}

// { role?, actif? } : promouvoir un joueur en créateur, désactiver un compte (RG-17)…
export async function modifierUtilisateur(admin, id, { role, actif } = {}) {
  if (role === undefined && actif === undefined) throw new ErreurApi(400, 'Rien à modifier : role ou actif');
  if (role !== undefined && !ROLES.includes(role)) throw new ErreurApi(400, `Rôle : ${ROLES.join(', ')}`);
  if (actif !== undefined && typeof actif !== 'boolean') throw new ErreurApi(400, 'actif : true ou false');
  // Sinon le dernier admin pourrait s'enfermer dehors
  if (typeof id === 'string' && id.toLowerCase() === admin.id) throw new ErreurApi(409, 'Vous ne pouvez pas changer votre propre rôle ou statut');

  const utilisateur = await depot.modifierUtilisateur(id, { role, actif });
  if (!utilisateur) throw new ErreurApi(404, 'Utilisateur introuvable');
  return utilisateur;
}

// Supprimer un compte : ses parties partent avec lui. Un compte qui a créé des quiz se désactive plutôt,
// pour ne pas effacer les quiz, les examens et les scores des autres.
export async function supprimerUtilisateur(admin, id) {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) throw new ErreurApi(400, 'Utilisateur : identifiant invalide');
  if (id.toLowerCase() === admin.id) throw new ErreurApi(409, 'Vous ne pouvez pas supprimer votre propre compte');
  const resultat = await depot.supprimerUtilisateur(id);
  if (!resultat) throw new ErreurApi(404, 'Utilisateur introuvable');
  if (resultat.quiz > 0) {
    throw new ErreurApi(409, `Ce compte a créé ${resultat.quiz} quiz : désactivez-le plutôt, ses quiz resteraient sans auteur`);
  }
}

// ---------- Tableau de bord (BF-A05) ----------

export async function tableauDeBord() {
  const [{ utilisateurs, quiz, parties }, demandesProfesseur] = await Promise.all([depot.tableauDeBord(), nombreEnAttente()]);
  // Toujours toutes les clés, même à 0 : l'interface n'a pas à deviner
  const parRole = Object.fromEntries(ROLES.map((r) => [r, 0]));
  let actifs = 0;
  for (const ligne of utilisateurs) {
    parRole[ligne.role] = ligne.total;
    actifs += ligne.actifs;
  }
  const parStatut = Object.fromEntries(STATUTS.map((s) => [s, 0]));
  for (const ligne of quiz) parStatut[ligne.statut] = ligne.total;

  return {
    utilisateurs: { total: Object.values(parRole).reduce((a, b) => a + b, 0), actifs, parRole },
    quiz: { total: Object.values(parStatut).reduce((a, b) => a + b, 0), aValider: parStatut.SOUMIS, parStatut },
    parties,
    demandesProfesseur,
  };
}

// ---------- Scores frauduleux (BF-A06) ----------

export async function retirerPartie(id, { retireeDuClassement } = {}) {
  if (typeof retireeDuClassement !== 'boolean') {
    throw new ErreurApi(400, 'retireeDuClassement : true ou false');
  }
  const partie = await depot.retirerPartie(id, retireeDuClassement);
  if (!partie) throw new ErreurApi(404, 'Partie introuvable');
  return partie;
}

// Les parties d'un quiz (?quizId=) ou de toute une catégorie (?categorieId=), tous créateurs confondus
export async function listerParties({ quizId, ...query } = {}) {
  if (typeof query.categorieId === 'string' && quizId === undefined) {
    return { parties: await depot.listerPartiesFiltrees(lireFiltres(query)) };
  }
  if (typeof quizId !== 'string') throw new ErreurApi(400, 'quizId ou categorieId est obligatoire');
  const quiz = await depot.trouverQuiz(quizId);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');
  return { quiz: { id: quiz.id, titre: quiz.titre }, parties: await depot.listerParties(quizId) };
}
