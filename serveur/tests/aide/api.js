// Outils partagés par les tests de l'API
import { readFile } from 'node:fs/promises';
import request from 'supertest';
import { app } from '../../src/app.js';
import { requete, fermerConnexions } from '../../src/db.js';

export const API = '/api/v1';
export const MOT_DE_PASSE = 'mot-de-passe-de-test';
export const UUID_INCONNU = '01a25838-0000-7000-8000-000000000000';

// Un navigateur sans cookie : un invité
export const invite = () => request.agent(app);

// Chaque fichier de test repart d'une base vide (les catégories restent)
export async function viderBase() {
  // CASCADE vide aussi « categorie » (elle référence son créateur) : on remet les catégories de départ
  await requete(`TRUNCATE utilisateur, quiz, question, reponse, partie, reponse_jouee, reponse_choisie CASCADE`);
  await requete(await readFile(new URL('../../donnees/categories.sql', import.meta.url), 'utf8'));
}

export { fermerConnexions, requete };

let compteur = 0;

// Inscrit un compte via l'API, lui donne un rôle, et renvoie un « navigateur » déjà connecté
export async function creerCompte(role = 'JOUEUR') {
  compteur += 1;
  const pseudo = `${role.toLowerCase()}_${compteur}`;
  const agent = request.agent(app);
  const res = await agent
    .post(`${API}/comptes/inscription`)
    .send({ pseudo, email: `${pseudo}@exemple.com`, motDePasse: MOT_DE_PASSE })
    .expect(201);
  if (role !== 'JOUEUR') {
    await requete('UPDATE utilisateur SET role = $1 WHERE id = $2', [role, res.body.id]);
  }
  return { agent, utilisateur: { ...res.body, role } };
}

export async function premiereCategorie() {
  const { rows } = await requete('SELECT id FROM categorie WHERE cree_par IS NULL ORDER BY nom LIMIT 1');
  return rows[0].id;
}

// Les 5 questions d'un quiz complet : les 3 types sont représentés
export const QUESTIONS = [
  {
    type: 'QCM_UNIQUE', enonce: 'Quel mot-clé déclare une constante ?', explication: 'const ne se réassigne pas.',
    reponses: [{ texte: 'var' }, { texte: 'let' }, { texte: 'const', estCorrecte: true }],
  },
  {
    type: 'VRAI_FAUX', enonce: 'typeof null vaut "object".',
    reponses: [{ texte: 'Vrai', estCorrecte: true }, { texte: 'Faux' }],
  },
  {
    type: 'QCM_MULTIPLE', enonce: 'Lesquelles sont des méthodes de tableau ?',
    reponses: [{ texte: 'map', estCorrecte: true }, { texte: 'filter', estCorrecte: true }, { texte: 'toFixed' }],
  },
  {
    type: 'QCM_UNIQUE', enonce: 'Que renvoie [].length ?',
    reponses: [{ texte: '0', estCorrecte: true }, { texte: 'undefined' }],
  },
  {
    type: 'QCM_UNIQUE', enonce: '2 + "2" vaut…',
    reponses: [{ texte: '4' }, { texte: '"22"', estCorrecte: true }],
  },
];

// Crée un brouillon (et ses questions) avec le navigateur d'un créateur.
// temps : le temps de chaque question (sauf si la question a déjà le sien)
export async function creerBrouillon(createur, { questions = QUESTIONS, temps = 20, ...champs } = {}) {
  const { body: quiz } = await createur
    .post(`${API}/createur/quiz`)
    .send({
      titre: 'Les bases de JavaScript', niveau: 'FACILE',
      categorieId: await premiereCategorie(), ...champs,
    })
    .expect(201);
  quiz.questions = [];
  for (const q of questions) {
    const { body } = await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send({ temps, ...q }).expect(201);
    quiz.questions.push(body);
  }
  return quiz;
}

// Brouillon → publié par son professeur (après la vérification automatique) : le quiz est jouable.
// admin : gardé pour les anciens appels, il ne sert plus (plus de validation par l'administration)
// eslint-disable-next-line no-unused-vars
export async function creerQuizPublie(createur, admin, options) {
  const quiz = await creerBrouillon(createur, options);
  await createur.post(`${API}/createur/quiz/${quiz.id}/publier`).expect(200);
  return quiz;
}

// Les identifiants des bonnes réponses d'une question (connues grâce à la création)
export function bonnesReponses(quiz, questionId) {
  return quiz.questions
    .find((q) => q.id === questionId)
    .reponses.filter((r) => r.estCorrecte)
    .map((r) => r.id);
}

// Recule le chrono de la question en cours, sans attendre pour de vrai
export function reculerChrono(partieId, secondes) {
  return requete(
    `UPDATE partie SET question_envoyee_le = now() - make_interval(secs => $2) WHERE id = $1`,
    [partieId, secondes]
  );
}
