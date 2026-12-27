import { LONGUEUR_MAX, normaliser } from '../../reponseCourte.js';
import { lireNombre } from '../../nombre.js';
import { URL_IMAGE } from '../images/images.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './quiz.depot.js';
import { listerPartiesFiltrees } from '../admin/admin.depot.js';
import { lireFiltres } from '../parties/filtres.js';
import { decouper } from '../../trous.js';
import { verifierQuiz } from './verification.js';
import { prevenirAbonnes } from '../profils/profils.js';

const NIVEAUX = ['FACILE', 'MOYEN', 'DIFFICILE'];
const MODES = ['PUBLIC', 'EXAMEN'];
const TYPES = ['QCM_UNIQUE', 'VRAI_FAUX', 'QCM_MULTIPLE', 'REPONSE_COURTE', 'NUMERIQUE', 'ORDRE', 'TROUS', 'SONDAGE'];
const MODIFIABLES = ['BROUILLON', 'REFUSE'];   // RG-04

// ---------- Validation ----------

function texte(valeur, nom, { min = 1, max, optionnel = false }) {
  if (valeur === undefined || valeur === null || valeur === '') {
    if (optionnel) return null;
    throw new ErreurApi(400, '{nom} est obligatoire', undefined, { nom });
  }
  if (typeof valeur !== 'string') throw new ErreurApi(400, '{nom} doit être un texte', undefined, { nom });
  const propre = valeur.trim();
  if (propre.length < min || propre.length > max) {
    throw new ErreurApi(400, '{nom} : de {min} à {max} caractères', undefined, { nom, min, max });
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
    if (!NIVEAUX.includes(d.niveau)) throw new ErreurApi(400, 'Niveau : {v1}', undefined, { v1: NIVEAUX.join(', ') });
    champs.niveau = d.niveau;
  }
  // La catégorie : facultative (null ou '' = « Sans catégorie »)
  if (present('categorieId') && d.categorieId !== undefined) {
    if (d.categorieId === null || d.categorieId === '') champs.categorieId = null;
    else if (typeof d.categorieId !== 'string' || !UUID.test(d.categorieId)) throw new ErreurApi(400, 'Catégorie inconnue');
    else champs.categorieId = d.categorieId;
  }
  // L'image commune à tout le quiz (au-dessus de chaque question) : une image envoyée, ou null pour la retirer
  if (d.image !== undefined) {
    if (d.image === null || d.image === '') champs.image = null;
    else if (typeof d.image !== 'string' || !URL_IMAGE.test(d.image)) throw new ErreurApi(400, "L'image du quiz doit être une image envoyée depuis l'appareil");
    else champs.image = d.image;
  }
  if (d.mode !== undefined) {
    if (!MODES.includes(d.mode)) throw new ErreurApi(400, 'Mode : {v1}', undefined, { v1: MODES.join(' ou ') });
    champs.mode = d.mode;
  }
  return champs;
}

// Le temps d'une question : de 5 à 300 secondes (30 par défaut à la création ; null = inchangé)
const TEMPS_MIN = 5;
const TEMPS_MAX = 300;
function tempsQuestion(t, optionnel = false) {
  if ((t === undefined || t === null) && optionnel) return null;
  if (!Number.isInteger(t) || t < TEMPS_MIN || t > TEMPS_MAX) {
    throw new ErreurApi(400, 'Temps : un entier de {TEMPS_MIN} à {TEMPS_MAX} secondes', undefined, { TEMPS_MIN, TEMPS_MAX });
  }
  return t;
}

// Les points d'une question (barème) : de 0 à 100, par quarts de point (0,5 ; 1,25…), 1 par défaut ; null = inchangé
const BAREME_MAX = 100;
function baremeQuestion(b, optionnel = false) {
  if ((b === undefined || b === null || b === '') && optionnel) return null;
  const n = typeof b === 'string' ? Number(b.replace(',', '.')) : b;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > BAREME_MAX || !Number.isInteger(n * 4)) {
    throw new ErreurApi(400, 'Points : un nombre de 0 à {BAREME_MAX} (par quarts de point, ex. 1, 1,5 ou 2,25)', undefined, { BAREME_MAX });
  }
  return n;
}

// Une image pour une réponse (QCM et sondage) : seulement une image envoyée sur l'application.
// Avec une image, le texte devient facultatif (« Schéma A » ou rien du tout).
const AVEC_IMAGES = ['QCM_UNIQUE', 'QCM_MULTIPLE', 'SONDAGE'];
function imageReponse(r, nom) {
  const image = texte(r?.image, `L'image de ${nom}`, { max: 80, optionnel: true });
  if (image && !URL_IMAGE.test(image)) throw new ErreurApi(400, 'L\'image de {nom} doit être une image envoyée depuis l\'appareil', undefined, { nom });
  return image;
}
function choix(r, nom, avecImage, max = 300) {
  const image = avecImage ? imageReponse(r, nom) : null;
  const t = texte(r?.texte, nom, { max, optionnel: Boolean(image) }) ?? '';
  return { texte: t, image };
}

function validerQuestion(d) {
  if (!TYPES.includes(d.type)) throw new ErreurApi(400, 'Type : {v1}', undefined, { v1: TYPES.join(', ') });
  const question = {
    type: d.type,
    enonce: texte(d.enonce, "L'énoncé", { max: 1000 }),
    explication: texte(d.explication, "L'explication", { max: 1000, optionnel: true }),
    extraitCode: texte(d.extraitCode, "L'extrait de code", { max: 5000, optionnel: true }),
    image: texte(d.image, "L'image", { max: 500, optionnel: true }),
    temps: tempsQuestion(d.temps, true),
    bareme: baremeQuestion(d.bareme, true),
    marge: null,
  };
  // Seulement https://, ou une image envoyée sur l'application : bloque les adresses piégées comme javascript:…
  if (question.image && !question.image.startsWith('https://') && !URL_IMAGE.test(question.image)) {
    throw new ErreurApi(400, "L'image doit être une adresse https:// ou une image envoyée");
  }
  if (!Array.isArray(d.reponses) && d.type !== 'TROUS') throw new ErreurApi(400, 'Les réponses sont obligatoires');

  // Numérique : une seule réponse, la valeur attendue (gardée telle qu'écrite, avec un point), et une marge
  if (question.type === 'NUMERIQUE') {
    if (d.reponses.length !== 1) throw new ErreurApi(400, 'Numérique : une seule réponse, la valeur attendue');
    const valeur = lireNombre(d.reponses[0]?.texte);
    if (valeur === null) throw new ErreurApi(400, 'Numérique : la valeur attendue doit être un nombre (ex. 42, 3,14, -0,5)');
    const marge = d.marge === undefined || d.marge === null || d.marge === '' ? 0 : lireNombre(d.marge);
    if (marge === null || marge < 0) throw new ErreurApi(400, 'Numérique : la marge doit être un nombre positif ou nul');
    question.marge = marge;
    question.reponses = [{ texte: String(valeur), estCorrecte: true }];
    return question;
  }

  // Texte à trous : les mots à trouver sont entre crochets dans l'énoncé ; on ignore d.reponses
  if (question.type === 'TROUS') {
    const { enonce, trous, erreur } = decouper(d.enonce);
    if (erreur) throw new ErreurApi(400, erreur);
    question.enonce = enonce;
    question.reponses = trous.map((variantes, i) => ({ texte: variantes.join('|'), estCorrecte: true, rang: i + 1 }));
    return question;
  }

  // Sondage : des choix, aucun n'est « bon » (hors score)
  if (question.type === 'SONDAGE') {
    if (d.reponses.length < 2 || d.reponses.length > 6) throw new ErreurApi(400, 'Sondage : de 2 à 6 choix');
    question.reponses = d.reponses.map((r, i) => ({ ...choix(r, `le choix ${i + 1}`, true), estCorrecte: false }));
    return question;
  }

  // Remettre dans l'ordre : les éléments sont donnés dans le BON ordre (rang 1, 2, 3…), de 2 à 6
  if (question.type === 'ORDRE') {
    if (d.reponses.length < 2 || d.reponses.length > 6) throw new ErreurApi(400, 'Remettre dans l’ordre : de 2 à 6 éléments');
    question.reponses = d.reponses.map((r, i) => ({
      texte: texte(r?.texte, `L'élément ${i + 1}`, { max: 300 }),
      estCorrecte: true,
      rang: i + 1,
    }));
    const formes = question.reponses.map((r) => r.texte.trim().toLowerCase());
    if (new Set(formes).size !== formes.length) throw new ErreurApi(400, 'Remettre dans l’ordre : deux éléments sont identiques');
    return question;
  }

  // Réponse courte : les réponses sont les mots ACCEPTÉS (toutes correctes), de 1 à 6
  const courte = question.type === 'REPONSE_COURTE';
  const reponses = d.reponses.map((r, i) => ({
    ...choix(r, `la réponse ${i + 1}`, AVEC_IMAGES.includes(question.type), courte ? LONGUEUR_MAX : 300),
    estCorrecte: courte ? true : r?.estCorrecte === true,
  }));
  const bonnes = reponses.filter((r) => r.estCorrecte).length;

  if (courte) {
    if (reponses.length < 1 || reponses.length > 6) {
      throw new ErreurApi(400, 'Réponse courte : de 1 à 6 réponses acceptées');
    }
    const formes = reponses.map((r) => normaliser(r.texte));
    if (formes.some((f) => !f)) throw new ErreurApi(400, 'Réponse courte : une réponse acceptée est vide');
    if (new Set(formes).size !== formes.length) {
      throw new ErreurApi(400, 'Réponse courte : deux réponses acceptées sont identiques (majuscules et accents ne comptent pas)');
    }
  } else if (question.type === 'VRAI_FAUX') {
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

// « Réseaux », « reseaux » et « RÉSEAUX  » : le même nom (sans accents, casse ni espaces en trop)
const cleCategorie = (nom) => nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Une catégorie ne se crée pas deux fois : un professeur ne recrée pas une catégorie commune
// (il l'utilise), ni une des siennes écrite autrement
async function refuserDoublon(utilisateur, nom, saufId = null) {
  if (utilisateur.role === 'ADMIN') return;
  const existantes = await depot.categoriesVisibles(utilisateur.id);
  const proprio = (c) => c.creePar ?? c.cree_par ?? null;
  const meme = existantes.find((c) => c.id !== saufId && [null, utilisateur.id].includes(proprio(c))
    && cleCategorie(c.nom) === cleCategorie(nom));
  if (!meme) return;
  throw new ErreurApi(409, proprio(meme) === null
    ? `La catégorie « ${meme.nom} » existe déjà pour tout le site : choisissez-la dans la liste`
    : `Vous avez déjà la catégorie « ${meme.nom} »`, 'CATEGORIE_EXISTANTE');
}

function categorieEnDouble(err) {
  if (err.code === '23505') throw new ErreurApi(409, 'Cette catégorie existe déjà');
  throw err;
}

// Ses catégories et les communes. Un créateur renomme et supprime les siennes ; l'admin, toutes.
export async function listerCategoriesEspace(utilisateur) {
  const admin = utilisateur.role === 'ADMIN';
  const categories = await depot.categoriesVisibles(admin ? null : utilisateur.id);
  return {
    categories: categories.map(({ cree_par: creePar, ...c }) => ({
      ...c,
      commune: creePar === null,
      parMoi: creePar === utilisateur.id,
      modifiable: admin || creePar === utilisateur.id,
    })),
    sansCategorie: await depot.nombreSansCategorie(admin ? null : utilisateur.id),
  };
}

function idCategorie(id) {
  if (typeof id !== 'string' || !UUID.test(id)) throw new ErreurApi(400, 'Catégorie : identifiant invalide');
}

// Supprimer directement une de SES catégories : ses quiz passent dans « Sans catégorie »
export async function supprimerCategorie(utilisateur, id) {
  idCategorie(id);
  const r = await depot.supprimerCategorie(id, utilisateur.role === 'ADMIN' ? null : utilisateur.id);
  if (!r) throw new ErreurApi(404, 'Catégorie introuvable');       // celle d'un autre « n'existe pas »
  return { quizDeplaces: r.quiz_deplaces };
}

// Un quiz ne se range que dans une catégorie commune ou dans une des siennes
async function verifierCategorie(utilisateur, categorieId) {
  if (!categorieId) return;
  const ok = await depot.categorieUtilisable(categorieId, utilisateur.role === 'ADMIN' ? null : utilisateur.id);
  if (!ok) throw new ErreurApi(400, 'Catégorie inconnue');
}

// L'admin crée des catégories communes (pour tout le monde) ; un créateur, les siennes
export async function creerCategorie(utilisateur, { nom } = {}) {
  const propre = nomCategorie(nom);
  const proprietaire = utilisateur.role === 'ADMIN' ? null : utilisateur.id;
  await refuserDoublon(utilisateur, propre);
  const c = await depot.creerCategorie(propre, proprietaire).catch(categorieEnDouble);
  return { id: c.id, nom: c.nom };
}

export async function renommerCategorie(utilisateur, id, { nom } = {}) {
  const propre = nomCategorie(nom);
  const restriction = utilisateur.role === 'ADMIN' ? null : utilisateur.id;
  await refuserDoublon(utilisateur, propre, id);
  const c = await depot.renommerCategorie(id, propre, restriction).catch(categorieEnDouble);
  // Anti-IDOR : la catégorie d'un autre créateur répond 404, comme une catégorie inexistante
  if (!c) throw new ErreurApi(404, 'Catégorie introuvable');
  return { id: c.id, nom: c.nom };
}

// Les parties de MES quiz, éventuellement d'une seule catégorie : jamais celles des quiz d'un autre
// Filtrables par catégorie (ou « sans »), type (QUIZ, EXAMEN, SESSION) et période (du, au)
export async function mesParties(utilisateur, query = {}) {
  return { parties: await listerPartiesFiltrees({ ...lireFiltres(query), createurId: utilisateur.id }) };
}

export function listerMesQuiz(utilisateur) {
  return depot.listerQuizDuCreateur(utilisateur.id);
}

export async function creerQuiz(utilisateur, donnees) {                        // BF-C01
  const champs = validerQuiz(donnees);
  await verifierCategorie(utilisateur, champs.categorieId);
  return depot.creerQuiz({ createurId: utilisateur.id, categorieId: null, ...champs }).catch(categorieInconnue);
}

export async function obtenirMonQuiz(utilisateur, id) {
  const quiz = await quizDuCreateur(id, utilisateur);
  quiz.questions = await depot.listerQuestionsAvecReponses(id);
  return quiz;
}

export async function modifierQuiz(utilisateur, id, donnees) {                 // BF-C01, RG-04
  await quizModifiable(id, utilisateur);
  const champs = validerQuiz(donnees, true);
  await verifierCategorie(utilisateur, champs.categorieId);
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

// importer des questions (lues dans un fichier Excel ou CSV par le navigateur) — 200 au plus.
// Chaque question est vérifiée comme si elle était ajoutée à la main ; une seule erreur et rien n'est importé.
export const IMPORT_MAX = 200;
export async function importerQuestions(utilisateur, quizId, { questions } = {}) {
  await quizModifiable(quizId, utilisateur);
  if (!Array.isArray(questions) || questions.length === 0) throw new ErreurApi(400, 'Aucune question à importer');
  if (questions.length > IMPORT_MAX) throw new ErreurApi(400, '{IMPORT_MAX} questions au plus par import', undefined, { IMPORT_MAX });
  const valides = questions.map((q, i) => {
    try {
      return validerQuestion(q ?? {});
    } catch (err) {
      if (err instanceof ErreurApi) throw new ErreurApi(400, 'Question {v1} : {message}', undefined, { v1: i + 1, message: err.message });
      throw err;
    }
  });
  const creees = await depot.ajouterQuestions(quizId, valides);
  return { importees: creees.length };
}

export async function modifierTemps(utilisateur, questionId, { temps } = {}) {
  if (typeof questionId !== 'string' || !UUID.test(questionId)) throw new ErreurApi(404, 'Question introuvable');
  const question = await depot.modifierTempsQuestion(questionId, utilisateur.id, tempsQuestion(temps));
  if (!question) throw new ErreurApi(404, 'Question introuvable ou quiz non modifiable');
  return question;
}

export async function modifierBareme(utilisateur, questionId, { bareme } = {}) {
  if (typeof questionId !== 'string' || !UUID.test(questionId)) throw new ErreurApi(404, 'Question introuvable');
  const question = await depot.modifierBaremeQuestion(questionId, utilisateur.id, baremeQuestion(bareme));
  if (!question) throw new ErreurApi(404, 'Question introuvable ou quiz non modifiable');
  return question;
}

// « Appliquer à toutes les questions » : le même temps et/ou les mêmes points pour tout le quiz
export async function reglerToutesLesQuestions(utilisateur, quizId, { temps, bareme } = {}) {
  await quizModifiable(quizId, utilisateur);
  const t = tempsQuestion(temps, true);
  const b = baremeQuestion(bareme, true);
  if (t === null && b === null) throw new ErreurApi(400, 'Indiquez un temps ou des points');
  return { modifiees: await depot.reglerQuestions(quizId, { temps: t, bareme: b }) };
}

export async function supprimerQuestion(utilisateur, questionId) {            // BF-C02
  const supprimee = await depot.supprimerQuestion(questionId, utilisateur.id).catch(dejaJoue);
  if (!supprimee) throw new ErreurApi(404, 'Question introuvable ou quiz non modifiable');
}

// Publier : le quiz devient public tout de suite, sans validation de l'administration (BF-C04, RG-02, RG-03).
// Le système vérifie d'abord qu'il est prêt (verification.js) ; sinon, rien ne change et le professeur
// reçoit la liste de ce qu'il faut corriger. Avant cela, le brouillon reste privé et sert déjà en classe.
export async function publier(utilisateur, id) {
  const quiz = await quizDuCreateur(id, utilisateur);
  if (quiz.mode === 'EXAMEN') {
    throw new ErreurApi(409, 'Un examen ne se publie pas : ouvrez-le depuis sa page, puis rendez-le public une fois fermé');
  }
  if (!MODIFIABLES.includes(quiz.statut)) {
    throw new ErreurApi(409, quiz.statut === 'PUBLIE' ? 'Ce quiz est déjà publié' : 'Seul un brouillon peut être publié (RG-01)');
  }
  const problemes = await verifierQuiz(quiz);
  if (problemes.length) {
    throw new ErreurApi(409, 'Le quiz n’est pas encore prêt : {v1}', 'VERIFICATION', { v1: problemes.join(' ') });
  }
  const publie = await depot.publierQuiz(id);
  if (!publie) throw new ErreurApi(409, 'Le quiz a changé entre-temps : rechargez la page');
  prevenirAbonnes(id).catch((err) => console.error('Abonnés non prévenus :', err.message));
  return publie;
}

// Ce que la vérification trouverait, sans rien publier (pour l'afficher avant le bouton « Publier »)
export async function verifier(utilisateur, id) {
  const quiz = await quizDuCreateur(id, utilisateur);
  return { problemes: await verifierQuiz(quiz) };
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
export async function rapport(utilisateur, quizId, query = {}) {
  const quiz = await quizDuCreateur(quizId, utilisateur);
  const { type, du, au } = lireFiltres(query);
  return {
    quiz: { id: quiz.id, titre: quiz.titre, statut: quiz.statut },
    parties: await listerPartiesFiltrees({ quizId, type, du, au }),
  };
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
  if (typeof valeur !== 'string') throw new ErreurApi(400, 'Le paramètre {nom} ne doit apparaître qu\'une fois', undefined, { nom });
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
    throw new ErreurApi(400, 'Niveau : {v1}', undefined, { v1: NIVEAUX.join(', ') });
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
  quiz.duree_estimee_secondes = quiz.duree_totale;
  return quiz;
}