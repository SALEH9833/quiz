// Les erreurs fréquentes d'un quiz (BF-C33) : combien d'élèves ont choisi chaque réponse,
// les mauvaises réponses tapées les plus fréquentes, et ceux qui n'ont rien répondu
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, creerQuizPublie, viderBase, fermerConnexions, QUESTIONS } from './aide/api.js';

let admin;
let prof;
let quiz;
const COURTE = { type: 'REPONSE_COURTE', enonce: 'Quel protocole traduit un nom de domaine en adresse IP ?', reponses: [{ texte: 'DNS' }] };

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
  quiz = await creerQuizPublie(prof, admin, { questions: [...QUESTIONS, COURTE] });
});
after(fermerConnexions);

// Joue tout le quiz ; choisir(question) donne { reponseIds } ou { texte } (ou rien : pas de réponse)
async function jouer(choisir) {
  const joueur = invite();
  const { body } = await joueur.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
  let question = body.question;
  while (question) {
    const complete = quiz.questions.find((q) => q.id === question.id);
    const { body: r } = await joueur.post(`${API}/parties/${body.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: [], ...choisir(complete) }).expect(200);
    question = r.questionSuivante;
  }
}
const texteDe = (q, texte) => q.reponses.find((r) => r.texte === texte).id;

it('chaque réponse avec le nombre d’élèves qui l’ont choisie, et les erreurs tapées les plus fréquentes', async () => {
  const constante = (q) => q.enonce.startsWith('Quel mot-clé');
  const courte = (q) => q.type === 'REPONSE_COURTE';
  // 3 élèves : deux choisissent « let » (faux), un « const » (juste) ; en réponse courte : http, HTTP, DNS
  await jouer((q) => (constante(q) ? { reponseIds: [texteDe(q, 'let')] } : courte(q) ? { texte: 'http' } : {}));
  await jouer((q) => (constante(q) ? { reponseIds: [texteDe(q, 'let')] } : courte(q) ? { texte: ' HTTP ' } : {}));
  await jouer((q) => (constante(q) ? { reponseIds: [texteDe(q, 'const')] } : courte(q) ? { texte: 'DNS' } : {}));
  // L'essai du professeur ne compte pas : il choisit « var » à toutes les questions où c'est possible
  const { body: essai } = await prof.post(`${API}/parties/essai`).send({ quizId: quiz.id }).expect(201);
  let question = essai.question;
  while (question) {
    const complete = quiz.questions.find((q) => q.id === question.id);
    const { body: r } = await prof.post(`${API}/parties/${essai.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: constante(complete) ? [texteDe(complete, 'var')] : [] }).expect(200);
    question = r.questionSuivante;
  }

  const { body } = await prof.get(`${API}/createur/quiz/${quiz.id}/statistiques`).expect(200);
  const q1 = body.questions.find((q) => q.enonce.startsWith('Quel mot-clé'));
  assert.equal(q1.type, 'QCM_UNIQUE');
  assert.equal(q1.reponses, 3);
  assert.equal(q1.ratees, 2);
  assert.deepEqual(q1.choix.map((c) => [c.texte, c.choisie, c.correcte]).sort(), [['const', 1, true], ['let', 2, false], ['var', 0, false]]);
  const qc = body.questions.find((q) => q.type === 'REPONSE_COURTE');
  assert.deepEqual(qc.erreursSaisies, [{ texte: 'http', nombre: 2 }]);     // « http » et « HTTP » : la même erreur
  assert.equal(qc.choix, undefined);
  // Les autres questions : personne n'a répondu
  const q2 = body.questions.find((q) => q.type === 'VRAI_FAUX');
  assert.equal(q2.sansReponse, 3);
  assert.ok(q2.choix.every((c) => c.choisie === 0));
});

it('un autre professeur ne voit pas les erreurs du quiz', async () => {
  const { agent: autre } = await creerCompte('CREATEUR');
  await autre.get(`${API}/createur/quiz/${quiz.id}/statistiques`).expect(404);
});
