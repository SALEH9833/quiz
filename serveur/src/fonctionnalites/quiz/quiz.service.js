import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './quiz.depot.js';
import { listerParties, listerPartiesFiltrees } from '../admin/admin.depot.js';

const NIVEAUX = ['FACILE', 'MOYEN', 'DIFFICILE'];
const MODES = ['PUBLIC', 'EXAMEN'];
const TYPES = ['QCM_UNIQUE', 'VRAI_FAUX', 'QCM_MULTIPLE'];
const MODIFIABLES = ['BROUILLON', 'REFUSE'];   // RG-04
const MINIMUM_QUESTIONS = 5;                     // RG-03

// ---------- Validation ----------

function texte(valeur, nom, { min = 1, max, optionnel = false }) {
  if (valeur === undefined || valeur === null || valeur === '') {
    if (optionnel) return null;
    throw new ErreurApi(400, `${nom} est obligatoire`);
  }
  if (typeof valeur !== 'string') throw new ErreurApi(400, `${nom} doit être un texte`);
  const propre = valeur.trim();
  if (propre.length < min || propre.length > max) {
    throw new ErreurApi(400, `${nom} : de ${min} à ${max} caractères`);
  }
  return propre;
}

// partiel = true pour une modification : seuls les champs envoyés sont vérifiés
function validerQuiz(d, partiel = false) {
  const present = (cle) => !partiel || d[cle] !== undefined;
  const champs = {};
  if (present('titre')) champs.titre = texte(d.titre, 'Le titre', { min: 3, max: 120 });
  if (present('description')) {
    champs.description = texte(d.description, 'La description', { max: 1000, optionnel: true });
  }
  if (present('niveau')) {
    if (!NIVEAUX.includes(d.niveau)) throw new ErreurApi(400, `Niveau : ${NIVEAUX.join(', ')}`);
    champs.niveau = d.niveau;
  }
  if (present('tempsParQuestion')) {
    const t = d.tempsParQuestion ?? 30;
    if (!Number.isInteger(t) || t < 5 || t > 120) {
      throw new ErreurApi(400, 'Temps par question : un entier de 5 à 120 secondes');
    }
    champs.tempsParQuestion = t;
  }
  if (present('categorieId')) champs.categorieId = texte(d.categorieId, 'La catégorie', { max: 36 });
  if (d.mode !== undefined) {
    if (!MODES.includes(d.mode)) throw new ErreurApi(400, `Mode : ${MODES.join(' ou ')}`);
    champs.mode = d.mode;
  }
  return champs;
}

function validerQuestion(d) {
  if (!TYPES.includes(d.type)) throw new ErreurApi(400, `Type : ${TYPES.join(', ')}`);
  const question = {
    type: d.type,
    enonce: texte(d.enonce, "L'énoncé", { max: 1000 }),
    explication: texte(d.explication, "L'explication", { max: 1000, optionnel: true }),
    extraitCode: texte(d.extraitCode, "L'extrait de code", { max: 5000, optionnel: true }),
    image: texte(d.image, "L'image", { max: 500, optionnel: true }),
  };
  // Seulement https:// : bloque les adresses piégées comme javascript:…
  if (question.image && !question.image.startsWith('https://')) {
    throw new ErreurApi(400, "L'image doit être une adresse https://");
  }
  if (!Array.isArray(d.reponses)) throw new ErreurApi(400, 'Les réponses sont obligatoires');

  const reponses = d.reponses.map((r, i) => ({
    texte: texte(r?.texte, `La réponse ${i + 1}`, { max: 300 }),
    estCorrecte: r?.estCorrecte === true,
  }));
  const bonnes = reponses.filter((r) => r.estCorrecte).length;

  if (question.type === 'VRAI_FAUX') {
    if (reponses.length !== 2 || bonnes !== 1) {
      throw new ErreurApi(400, 'Vrai/Faux : exactement 2 réponses, dont 1 correcte (RG-08)');
    }
  } else {
    if (reponses.length < 2 || reponses.length > 6) {
      throw new ErreurApi(400, 'De 2 à 6 réponses (RG-06)');
    }
    if (question.type === 'QCM_UNIQUE' && bonnes !== 1) {
      throw new ErreurApi(400, 'QCM unique : exactement 1 bonne réponse (RG-06)');
    }
    if (question.type === 'QCM_MULTIPLE' && bonnes < 2) {
      throw new ErreurApi(400, 'QCM multiple : au moins 2 bonnes réponses (RG-07)');
    }
  }
  question.reponses = reponses;
  return question;
}

// ---------- Contrôles d'accès ----------

async function quizDuCreateur(id, utilisateur) {
  const quiz = await depot.trouverQuizDuCreateur(id, utilisateur.id);
  // 404 et pas 403 : on ne révèle même pas que le quiz d'un autre existe
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');
  return quiz;
}

async function quizModifiable(id, utilisateur) {
  const quiz = await quizDuCreateur(id, utilisateur);
  if (!MODIFIABLES.includes(quiz.statut)) {
    throw new ErreurApi(409, 'Ce quiz ne peut plus être modifié (RG-04)');
  }
  return quiz;
}

// Une question ou un quiz déjà joué (puis dépublié) est référencé par des parties
function dejaJoue(err) {
  if (err.code === '23503') {
    throw new ErreurApi(409, 'Déjà joué dans des parties : suppression ou modification impossible');
  }
  throw err;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function categorieInconnue(err) {
  if (err.code === '23503') throw new ErreurApi(400, 'Catégorie inconnue');   // clé étrangère
  throw err;
}

// ---------- Cas d'utilisation : espace créateur ----------

export function listerCategories() {
  return depot.listerCategories();
}

function nomCategorie(nom) {
  const propre = typeof nom === 'string' ? nom.trim() : '';
  if (propre.length < 2 || propre.length > 50) throw new ErreurApi(400, 'Nom de catégorie : de 2 à 50 caractères');
  return propre;
}

function categorieEnDouble(err) {
  if (err.code === '23505') throw new ErreurApi(409, 'Cette catégorie existe déjà');
  throw err;
}

// Toutes les catégories, avec « modifiable » : l'admin peut tout renommer, un créateur seulement les siennes
export async function listerCategoriesEspace(utilisateur) {
  const categories = await depot.listerCategoriesDetaillees();
  return categories.map(({ cree_par: creePar, suppression_demandee_par: demandeurId, demandeur, suppression_demandee_le: le, ...c }) => ({
    ...c,
    parMoi: creePar === utilisateur.id,
    modifiable: utilisateur.role === 'ADMIN' || creePar === utilisateur.id,
    // Seul l'admin supprime ; un créateur en fait la demande. La demande en cours, s'il y en a une :
    demandeSuppression: le ? { par: demandeur ?? 'un compte supprimé', le, parMoi: demandeurId === utilisateur.id } : null,
  }));
}

function idCategorie(id) {
  if (typeof id !== 'string' || !UUID.test(id)) throw new ErreurApi(400, 'Catégorie : identifiant invalide');
}

export async function demanderSuppressionCategorie(utilisateur, id) {
  idCategorie(id);
  if (utilisateur.role === 'ADMIN') throw new ErreurApi(400, 'L’admin supprime directement la catégorie');
  if (!(await depot.categorieExiste(id))) throw new ErreurApi(404, 'Catégorie introuvable');
  if (!(await depot.demanderSuppression(id, utilisateur.id))) {
    throw new ErreurApi(409, 'La suppression de cette catégorie est déjà demandée', 'DEJA_DEMANDEE');
  }
}

// Le créateur annule sa demande ; l'admin la refuse
export async function retirerDemandeSuppression(utilisateur, id) {
  idCategorie(id);
  const restriction = utilisateur.role === 'ADMIN' ? null : utilisateur.id;
  if (!(await depot.retirerDemande(id, restriction))) throw new ErreurApi(404, 'Aucune demande de suppression à retirer');
}

export async function creerCategorie(utilisateur, { nom } = {}) {
  const propre = nomCategorie(nom);
  const c = await depot.creerCategorie(propre, utilisateur.id).catch(categorieEnDouble);
  return { id: c.id, nom: c.nom };
}

export async function renommerCategorie(utilisateur, id, { nom } = {}) {
  const propre = nomCategorie(nom);
  const restriction = utilisateur.role === 'ADMIN' ? null : utilisateur.id;
  const c = await depot.renommerCategorie(id, propre, restriction).catch(categorieEnDouble);
  // Anti-IDOR : la catégorie d'un autre créateur répond 404, comme une catégorie inexistante
  if (!c) throw new ErreurApi(404, 'Catégorie introuvable');
  return { id: c.id, nom: c.nom };
}

// Les parties de MES quiz, éventuellement d'une seule catégorie : jamais celles des quiz d'un autre
export async function mesParties(utilisateur, { categorieId } = {}) {
  if (categorieId !== undefined && (typeof categorieId !== 'string' || !UUID.test(categorieId))) {
    throw new ErreurApi(400, 'Identifiant de catégorie invalide');
  }
  return { parties: await listerPartiesFiltrees({ categorieId: categorieId ?? null, createurId: utilisateur.id }) };
}

export function listerMesQuiz(utilisateur) {
  return depot.listerQuizDuCreateur(utilisateur.id);
}

export async function creerQuiz(utilisateur, donnees) {                        // BF-C01
  const champs = validerQuiz(donnees);
  return depot.creerQuiz({ createurId: utilisateur.id, ...champs }).catch(categorieInconnue);
}

export async function obtenirMonQuiz(utilisateur, id) {
  const quiz = await quizDuCreateur(id, utilisateur);
  quiz.questions = await depot.listerQuestionsAvecReponses(id);
  return quiz;
}

export async function modifierQuiz(utilisateur, id, donnees) {                 // BF-C01, RG-04
  await quizModifiable(id, utilisateur);
  const champs = validerQuiz(donnees, true);
  return depot.modifierQuiz(id, champs).catch(categorieInconnue);
}

export async function supprimerQuiz(utilisateur, id) {                        // RG-01
  const quiz = await quizDuCreateur(id, utilisateur);
  if (quiz.statut !== 'BROUILLON') {
    throw new ErreurApi(409, 'Seul un brouillon peut être supprimé (RG-01)');
  }
  await depot.supprimerQuiz(id).catch(dejaJoue);
}

export async function ajouterQuestion(utilisateur, quizId, donnees) {          // BF-C02, BF-C03
  await quizModifiable(quizId, utilisateur);
  return depot.ajouterQuestion(quizId, validerQuestion(donnees));
}

export async function supprimerQuestion(utilisateur, questionId) {            // BF-C02
  const supprimee = await depot.supprimerQuestion(questionId, utilisateur.id).catch(dejaJoue);
  if (!supprimee) throw new ErreurApi(404, 'Question introuvable ou quiz non modifiable');
}

export async function soumettre(utilisateur, id) {                            // BF-C04, RG-03
  const quiz = await quizDuCreateur(id, utilisateur);
  if (quiz.mode === 'EXAMEN') {
    throw new ErreurApi(409, 'Un examen ne passe pas par la validation : ouvrez-le depuis sa page');
  }
  if (quiz.statut !== 'BROUILLON') {
    throw new ErreurApi(409, 'Seul un brouillon peut être soumis (RG-01)');
  }
  const nombre = await depot.compterQuestions(id);
  if (nombre < MINIMUM_QUESTIONS) {
    throw new ErreurApi(409,
      `Il faut au moins ${MINIMUM_QUESTIONS} questions pour soumettre (${nombre} pour l'instant, RG-03)`);
  }
  return depot.changerStatut(id, 'SOUMIS');
}

export async function modifierQuestion(utilisateur, questionId, donnees) {         // BF-C02
  const existante = await depot.trouverQuestionDuCreateur(questionId, utilisateur.id);
  if (!existante) throw new ErreurApi(404, 'Question introuvable');
  if (!MODIFIABLES.includes(existante.statut)) {
    throw new ErreurApi(409, 'Ce quiz ne peut plus être modifié (RG-04)');
  }
  return depot.remplacerQuestion(questionId, validerQuestion(donnees)).catch(dejaJoue);
}

// Corps : { questionIds: [...] } — toutes les questions du quiz, dans le nouvel ordre
export async function ordonnerQuestions(utilisateur, quizId, { questionIds } = {}) {   // BF-C02
  await quizModifiable(quizId, utilisateur);
  if (!Array.isArray(questionIds) || questionIds.some((id) => typeof id !== 'string' || !UUID.test(id))) {
    throw new ErreurApi(400, 'questionIds : un tableau d’identifiants de questions');
  }
  const actuelles = await depot.idsDesQuestions(quizId);
  const demandees = new Set(questionIds.map((id) => id.toLowerCase()));
  if (demandees.size !== questionIds.length || questionIds.length !== actuelles.length
      || actuelles.some((id) => !demandees.has(id))) {
    throw new ErreurApi(400, 'questionIds doit contenir chaque question du quiz, une seule fois');
  }
  await depot.reordonner(quizId, questionIds);
  return depot.listerQuestionsAvecReponses(quizId);
}

// Le rapport de mon quiz : qui l'a passé, avec quel score (le créateur ne voit que ses quiz)
export async function rapport(utilisateur, quizId) {
  const quiz = await quizDuCreateur(quizId, utilisateur);
  return { quiz: { id: quiz.id, titre: quiz.titre, statut: quiz.statut }, parties: await listerParties(quizId) };
}

export async function statistiques(utilisateur, quizId) {                     // BF-C05
  const quiz = await quizDuCreateur(quizId, utilisateur);
  return { quizId: quiz.id, titre: quiz.titre, statut: quiz.statut, ...(await depot.statistiquesQuiz(quizId)) };
}

// ---------- Catalogue public (BF-P01 à BF-P03) ----------

const PAR_PAGE = 12;

// ?niveau=A&niveau=B donne un tableau : on n'accepte qu'une seule valeur texte
function parametre(valeur, nom) {
  if (valeur === undefined || valeur === '') return null;
  if (typeof valeur !== 'string') throw new ErreurApi(400, `Le paramètre ${nom} ne doit apparaître qu'une fois`);
  return valeur;
}

// % et _ sont des jokers en SQL : on les neutralise pour qu'ils soient cherchés tels quels
function echapperJokers(texte) {
  return texte.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function listerQuizPublics(query) {
  const categorieId = parametre(query.categorie, 'categorie');
  const niveau = parametre(query.niveau, 'niveau');
  const q = parametre(query.q, 'q');
  const pageTexte = parametre(query.page, 'page') ?? '1';

  if (niveau !== null && !NIVEAUX.includes(niveau)) {
    throw new ErreurApi(400, `Niveau : ${NIVEAUX.join(', ')}`);
  }
  const recherche = q === null ? null : q.trim();
  if (recherche !== null && recherche.length > 100) {
    throw new ErreurApi(400, 'Recherche : 100 caractères au maximum');
  }
  const page = Number(pageTexte);
  if (!Number.isInteger(page) || page < 1 || page > 1000) {
    throw new ErreurApi(400, 'Page : un entier de 1 à 1000');
  }

  const { quiz, total } = await depot.listerQuizPublics({
    categorieId,
    niveau,
    recherche: recherche ? echapperJokers(recherche) : null,
    limite: PAR_PAGE,
    decalage: (page - 1) * PAR_PAGE,
  });
  return { quiz, page, parPage: PAR_PAGE, total, pages: Math.ceil(total / PAR_PAGE) };
}

export async function obtenirQuizPublic(id) {
  const quiz = await depot.trouverQuizPublic(id);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');   // brouillon, soumis, archivé… : invisible (RG-02)
  quiz.duree_estimee_secondes = quiz.nombre_questions * quiz.temps_par_question;
  return quiz;
}