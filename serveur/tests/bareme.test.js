import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, UUID_INCONNU, QUESTIONS, invite, creerCompte, creerBrouillon, creerQuizPublie, bonnesReponses,
  viderBase, fermerConnexions,
} from './aide/api.js';

let admin;
let createur;
let autreCreateur;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
  ({ agent: autreCreateur } = await creerCompte('CREATEUR'));
});
after(fermerConnexions);

describe('Barème : les points de chaque question', () => {
  it('1 point par défaut, ou les points choisis à la création', async () => {
    const quiz = await creerBrouillon(createur, {
      questions: [QUESTIONS[0], { ...QUESTIONS[1], bareme: 2.5 }, { ...QUESTIONS[2], bareme: '1,25' }],
    });
    assert.deepEqual(quiz.questions.map((q) => q.bareme), [1, 2.5, 1.25]);
    const { body } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.deepEqual(body.questions.map((q) => q.bareme), [1, 2.5, 1.25]);
  });

  it('refuse des points négatifs, trop grands ou plus fins qu’un quart de point', async () => {
    const quiz = await creerBrouillon(createur, { questions: [] });
    for (const bareme of [-1, 101, 0.1, 'abc']) {
      await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send({ ...QUESTIONS[0], bareme }).expect(400);
    }
  });

  it('modifier une question sans points garde les siens', async () => {
    const quiz = await creerBrouillon(createur, { questions: [{ ...QUESTIONS[0], bareme: 3 }] });
    const { body } = await createur.patch(`${API}/createur/questions/${quiz.questions[0].id}`)
      .send({ ...QUESTIONS[0], enonce: 'Nouvel énoncé' }).expect(200);
    assert.equal(body.bareme, 3);
  });

  it('change les points d’une question depuis sa carte (son créateur seulement)', async () => {
    const quiz = await creerBrouillon(createur, { questions: [QUESTIONS[0]] });
    const id = quiz.questions[0].id;
    const { body } = await createur.put(`${API}/createur/questions/${id}/bareme`).send({ bareme: 4 }).expect(200);
    assert.equal(body.bareme, 4);
    await autreCreateur.put(`${API}/createur/questions/${id}/bareme`).send({ bareme: 2 }).expect(404);
    await createur.put(`${API}/createur/questions/${UUID_INCONNU}/bareme`).send({ bareme: 2 }).expect(404);
    await createur.put(`${API}/createur/questions/${id}/bareme`).send({ bareme: 500 }).expect(400);
  });

  it('applique le même temps et les mêmes points à toutes les questions', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 3) });
    const { body } = await createur.put(`${API}/createur/quiz/${quiz.id}/questions/reglage`)
      .send({ temps: 120, bareme: 2 }).expect(200);
    assert.equal(body.modifiees, 3);
    const { body: lu } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.ok(lu.questions.every((q) => q.temps === 120 && q.bareme === 2));

    // Seulement les points : le temps ne bouge pas
    await createur.put(`${API}/createur/quiz/${quiz.id}/questions/reglage`).send({ bareme: 0.5 }).expect(200);
    const { body: relu } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.ok(relu.questions.every((q) => q.temps === 120 && q.bareme === 0.5));

    await createur.put(`${API}/createur/quiz/${quiz.id}/questions/reglage`).send({}).expect(400);
    await autreCreateur.put(`${API}/createur/quiz/${quiz.id}/questions/reglage`).send({ bareme: 1 }).expect(404);
  });

  it('un quiz publié ne se règle plus', async () => {
    const quiz = await creerQuizPublie(createur, admin);
    await createur.put(`${API}/createur/quiz/${quiz.id}/questions/reglage`).send({ bareme: 2 }).expect(409);
    await createur.put(`${API}/createur/questions/${quiz.questions[0].id}/bareme`).send({ bareme: 2 }).expect(404);
  });
});

describe('Barème : la note de la partie', () => {
  it('additionne les points des questions justes, sur le barème du quiz', async () => {
    // 5 questions : 4 + 1 + 1 + 1 + 3 = 10 points ; on rate la première (4 points)
    const baremes = [4, 1, 1, 1, 3];
    const quiz = await creerQuizPublie(createur, admin, {
      questions: QUESTIONS.map((q, i) => ({ ...q, bareme: baremes[i] })),
    });
    const ratee = quiz.questions[0].id;
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    let question = body.question;
    while (question) {
      const choix = question.id === ratee ? [] : bonnesReponses(quiz, question.id);
      const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: choix }).expect(200);
      question = r.questionSuivante;
    }
    const { body: resultat } = await agent.get(`${API}/parties/${body.partieId}/resultat`).expect(200);
    assert.equal(resultat.pointsObtenus, 6);
    assert.equal(resultat.pointsTotal, 10);
    assert.equal(resultat.bonnesReponses, 4);
  });
});
