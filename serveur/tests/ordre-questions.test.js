// Chacun à son rythme : l'ordre des questions est un choix du professeur (RG-70).
// Par défaut, l'ordre du quiz, le même pour tous ; sinon, mélangé pour chaque élève.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, creerQuizPublie, viderBase, fermerConnexions, bonnesReponses } from './aide/api.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
const QUESTIONS = Array.from({ length: 6 }, (_, i) => ({
  type: 'QCM_UNIQUE', enonce: `Question ${i + 1}`,
  reponses: [{ texte: 'A', estCorrecte: true }, { texte: 'B' }, { texte: 'C' }],
}));
let prof;
let autreProf;
let publie;

before(async () => {
  await viderBase();
  const { agent: admin } = await creerCompte('ADMIN');
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  publie = await creerQuizPublie(prof, admin, { questions: QUESTIONS });
});
after(fermerConnexions);

// Un élève entre, fait tout le quiz, et renvoie les énoncés dans l'ordre où il les a reçus
async function parcours(s, nom) {
  const eleve = invite();
  await eleve.post(`${API}/sessions/${s.code}/participants`).send({ participant: nom }).set('User-Agent', UA).expect(201);
  return eleve;
}
async function jouer(eleve) {
  const { body: depart } = await eleve.post(`${API}/sessions/participant/commencer`).expect(201);
  const vus = [];
  let question = depart.question;
  while (question) {
    vus.push(question.enonce);
    const { body: r } = await eleve.post(`${API}/parties/${depart.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: bonnesReponses(publie, question.id) }).expect(200);
    question = r.questionSuivante;
  }
  return vus;
}
const ordreDuQuiz = QUESTIONS.map((q) => q.enonce);

describe('Chacun à son rythme : ordre des questions', () => {
  it('par défaut, l’ordre du quiz pour tous les élèves', async () => {
    const { body: s } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id }).expect(201);
    const { body: lu } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(lu.session.melanger, false);
    const eleves = [await parcours(s, 'Ali'), await parcours(s, 'Bea'), await parcours(s, 'Chloé')];
    await prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    for (const e of eleves) assert.deepEqual(await jouer(e), ordreDuQuiz);
  });

  it('mélangé au choix du professeur : chaque élève a son ordre, toutes les questions une fois', async () => {
    const { body: s } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id, melanger: true }).expect(201);
    const eleves = [];
    for (const nom of ['Dina', 'Eli', 'Fanta', 'Gael', 'Hugo']) eleves.push(await parcours(s, nom));
    await prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const ordres = [];
    for (const e of eleves) ordres.push(await jouer(e));
    for (const o of ordres) assert.deepEqual([...o].sort(), [...ordreDuQuiz].sort());
    assert.ok(ordres.some((o) => o.join() !== ordreDuQuiz.join()), 'au moins un ordre mélangé');
    assert.ok(new Set(ordres.map((o) => o.join())).size > 1, 'pas le même ordre pour tous');
  });

  it('se change dans la salle d’attente ; en direct, toujours l’ordre du quiz ; refusé si ce n’est pas un booléen', async () => {
    const { body: s } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id }).expect(201);
    let { body } = await prof.patch(`${API}/createur/sessions/${s.id}`).send({ melanger: true }).expect(200);
    assert.equal(body.melanger, true);
    ({ body } = await prof.patch(`${API}/createur/sessions/${s.id}`).send({ ordreAleatoire: false }).expect(200));
    assert.equal(body.melanger, false);
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ melanger: 'oui' }).expect(400);
    await autreProf.patch(`${API}/createur/sessions/${s.id}`).send({ melanger: true }).expect(404);
    await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id, melanger: 1 }).expect(400);
    const { body: d } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id, ordreAleatoire: false, melanger: true }).expect(201);
    const { body: lu } = await prof.get(`${API}/createur/sessions/${d.id}`).expect(200);
    assert.equal(lu.session.melanger, false);
  });

  it('un devoir suit aussi le choix du professeur', async () => {
    const { body: s } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id, devoir: true, echeance: null }).expect(201);
    const e = await parcours(s, 'Ibra');
    assert.deepEqual(await jouer(e), ordreDuQuiz);
  });
});
