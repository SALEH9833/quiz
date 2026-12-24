// Publier un quiz sans attendre l'administration : le système vérifie d'abord qu'il est prêt.
// Rien n'est publié tant qu'il reste un problème ; le professeur reçoit la liste de ce qu'il faut corriger.
// L'administration garde la main après coup : elle peut retirer un quiz publié, avec un motif (RG-02).
import { requete } from '../../db.js';
import { listerQuestionsAvecReponses } from './quiz.depot.js';

export const MINIMUM_QUESTIONS = 5;          // RG-03
const AVEC_BONNE_REPONSE = ['QCM_UNIQUE', 'VRAI_FAUX', 'QCM_MULTIPLE'];

// Des mots grossiers ou injurieux (français, anglais, arabe et darija écrits en lettres latines ou arabes).
// La comparaison se fait mot par mot, sans accents ni majuscules : « conception » ne contient pas d'insulte.
const MOTS_INTERDITS = new Set([
  'connard', 'connasse', 'conasse', 'salope', 'salaud', 'encule', 'enculer', 'enculee', 'pute', 'putain', 'batard',
  'batarde', 'niquer', 'ntm', 'fdp', 'pede', 'bougnoule', 'negro', 'couille',
  'couilles', 'chiasse', 'merdeux', 'triso', 'pouffiasse', 'grognasse',
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'asshole', 'bastard', 'cunt', 'faggot', 'nigger', 'nigga', 'whore', 'slut',
  'zebi', 'zebbi', 'kahba', 'qahba', 'khra', 'nikmok', 'tabon', 'taboun', 'zamel', 'weld lhram',
  'قحبة', 'زامل', 'زب', 'نيك', 'شرموطة', 'خرا', 'منيوك',
]);

function sansAccents(texte) {
  return texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Les mots interdits trouvés dans un texte (un mot peut être fait de deux mots : « weld lhram »)
export function motsInterdits(texte) {
  if (typeof texte !== 'string' || texte === '') return [];
  const mots = sansAccents(texte).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const trouves = new Set();
  for (let i = 0; i < mots.length; i++) {
    if (MOTS_INTERDITS.has(mots[i])) trouves.add(mots[i]);
    if (i + 1 < mots.length && MOTS_INTERDITS.has(`${mots[i]} ${mots[i + 1]}`)) trouves.add(`${mots[i]} ${mots[i + 1]}`);
  }
  return [...trouves];
}

const resumer = (texte) => (texte.length > 60 ? `${texte.slice(0, 57)}…` : texte);

// La liste des problèmes (vide : le quiz peut être publié)
export async function verifierQuiz(quiz) {
  const problemes = [];
  if (!quiz.titre || quiz.titre.trim().length < 3) problemes.push('Le titre doit faire au moins 3 caractères.');

  const questions = await listerQuestionsAvecReponses(quiz.id);
  if (questions.length < MINIMUM_QUESTIONS) {
    problemes.push(`Il faut au moins ${MINIMUM_QUESTIONS} questions (${questions.length} pour l’instant).`);
  }
  if (questions.length > 0 && questions.every((q) => q.type === 'SONDAGE')) {
    problemes.push('Un quiz public a au moins une question notée (pas seulement des sondages).');
  }

  const vus = new Map();
  questions.forEach((q, i) => {
    const n = i + 1;
    const enonce = (q.enonce ?? '').trim();
    if (enonce.length < 3) problemes.push(`Question ${n} : l’énoncé est vide ou trop court.`);
    const cle = sansAccents(enonce).replace(/\s+/g, ' ');
    if (cle && vus.has(cle)) problemes.push(`Question ${n} : même énoncé que la question ${vus.get(cle)}.`);
    else if (cle) vus.set(cle, n);

    const reponses = q.reponses ?? [];
    if (AVEC_BONNE_REPONSE.includes(q.type)) {
      if (reponses.length < 2) problemes.push(`Question ${n} : il faut au moins 2 réponses.`);
      if (!reponses.some((r) => r.estCorrecte)) problemes.push(`Question ${n} : aucune bonne réponse n’est cochée.`);
      if (q.type !== 'QCM_MULTIPLE' && reponses.filter((r) => r.estCorrecte).length > 1) {
        problemes.push(`Question ${n} : une seule bonne réponse est attendue.`);
      }
      // Deux réponses identiques : même texte et même image (deux images différentes sans texte, c'est permis)
      const formes = reponses.map((r) => `${sansAccents((r.texte ?? '').trim())}|${r.image ?? ''}`);
      if (new Set(formes).size !== formes.length) problemes.push(`Question ${n} : deux réponses sont identiques.`);
    }
    if (reponses.some((r) => (r.texte ?? '').trim() === '' && !r.image)) problemes.push(`Question ${n} : une réponse est vide.`);
  });

  // Le langage : titre, description, énoncés, réponses, explications
  const textes = [
    ['Le titre', quiz.titre], ['La description', quiz.description],
    ...questions.flatMap((q, i) => [
      [`Question ${i + 1}`, q.enonce], [`Question ${i + 1} (explication)`, q.explication],
      ...(q.reponses ?? []).map((r) => [`Question ${i + 1} (réponse « ${resumer(r.texte ?? '')} »)`, r.texte]),
    ]),
  ];
  for (const [ou, texte] of textes) {
    const mots = motsInterdits(texte);
    if (mots.length) problemes.push(`${ou} : langage inapproprié (${mots.join(', ')}).`);
  }

  // Les images envoyées doivent toujours exister
  const envoyee = (url) => typeof url === 'string' && url.startsWith('/api/v1/images/');
  const images = questions.flatMap((q) => [q.image, ...(q.reponses ?? []).map((r) => r.image)]).filter(envoyee);
  if (images.length) {
    const ids = images.map((url) => url.split('/').pop());
    const { rows } = await requete('SELECT id::text FROM image WHERE id::text = ANY($1)', [ids]);
    const presentes = new Set(rows.map((r) => r.id));
    const absente = (url) => envoyee(url) && !presentes.has(url.split('/').pop());
    questions.forEach((q, i) => {
      if (absente(q.image)) problemes.push(`Question ${i + 1} : l’image n’existe plus, choisissez-la de nouveau.`);
      if ((q.reponses ?? []).some((r) => absente(r.image))) problemes.push(`Question ${i + 1} : l’image d’une réponse n’existe plus.`);
    });
  }
  return problemes;
}
