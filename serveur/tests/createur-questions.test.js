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

// Joue une partie complète en invité ; bien(q) dit s'il faut répondre juste
async function jouer(quiz, bien = () => true) {
  const agent = invite();
  const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
  let question = body.question;
  while (question) {
    const choix = bien(question) ? bonnesReponses(quiz, question.id) : [];
    const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: choix }).expect(200);
    question = r.questionSuivante;
  }
}

describe('Modifier une question (BF-C02)', () => {
  const nouvelle = {
    type: 'VRAI_FAUX', enonce: 'NaN === NaN', explication: 'NaN est différent de tout, même de lui-même.',
    reponses: [{ texte: 'Vrai' }, { texte: 'Faux', estCorrecte: true }],
  };

  it('remplace l’énoncé et les réponses, garde la position', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 2) });
    const cible = quiz.questions[1];
    const res = await createur.patch(`${API}/createur/questions/${cible.id}`).send(nouvelle).expect(200);
    assert.equal(res.body.id, cible.id);
    assert.equal(res.body.ordre, 2);
    assert.equal(res.body.enonce, 'NaN === NaN');
    assert.equal(res.body.type, 'VRAI_FAUX');
    assert.deepEqual(res.body.reponses.map((r) => [r.texte, r.estCorrecte]), [['Vrai', false], ['Faux', true]]);

    const { body } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.equal(body.questions[1].reponses.length, 2);              // les anciennes ont disparu
  });

  it('mêmes règles qu’à la création (RG-06 à RG-08)', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 1) });
    await createur.patch(`${API}/createur/questions/${quiz.questions[0].id}`)
      .send({ ...nouvelle, reponses: [{ texte: 'Vrai', estCorrecte: true }, { texte: 'Faux', estCorrecte: true }] })
      .expect(400);
  });

  it('404 pour la question d’un autre créateur ou inconnue, 400 si mal formée', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 1) });
    await autreCreateur.patch(`${API}/createur/questions/${quiz.questions[0].id}`).send(nouvelle).expect(404);
    await createur.patch(`${API}/createur/questions/${UUID_INCONNU}`).send(nouvelle).expect(404);
    await createur.patch(`${API}/createur/questions/abc`).send(nouvelle).expect(400);
  });

  it('409 si le quiz est soumis (RG-04)', async () => {
    const quiz = await creerBrouillon(createur);
    await createur.post(`${API}/createur/quiz/${quiz.id}/soumettre`).expect(200);
    await createur.patch(`${API}/createur/questions/${quiz.questions[0].id}`).send(nouvelle).expect(409);
  });
});

describe('Temps de chaque question', () => {
  it('30 s par défaut ; réglable à la création, sur la carte (PUT temps) ; le jeu suit le temps de chaque question', async () => {
    const quiz = await creerBrouillon(createur, { questions: [] });
    const { body: q1 } = await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send({ ...QUESTIONS[0], temps: undefined }).expect(201);
    assert.equal(q1.temps, 30);
    const { body: q2 } = await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send({ ...QUESTIONS[1], temps: 45 }).expect(201);
    assert.equal(q2.temps, 45);
    const { body: change } = await createur.put(`${API}/createur/questions/${q1.id}/temps`).send({ temps: 12 }).expect(200);
    assert.equal(change.temps, 12);
    // Modifier l'énoncé sans envoyer le temps : il est gardé
    const { body: modifiee } = await createur.patch(`${API}/createur/questions/${q2.id}`).send({ ...QUESTIONS[1], temps: undefined }).expect(200);
    assert.equal(modifiee.temps, 45);
    const { body: complet } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.deepEqual(complet.questions.map((q) => q.temps), [12, 45]);
    assert.equal(complet.dureeTotale, 57);
  });

  it('400 hors de 5 à 300 s ou pas un entier ; 404 pour la question d’un autre ou un quiz soumis', async () => {
    const quiz = await creerBrouillon(createur);
    const id = quiz.questions[0].id;
    for (const temps of [2, 301, 10.5, '20', null]) {
      await createur.put(`${API}/createur/questions/${id}/temps`).send({ temps }).expect(400);
    }
    await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send({ ...QUESTIONS[0], temps: 4 }).expect(400);
    await autreCreateur.put(`${API}/createur/questions/${id}/temps`).send({ temps: 20 }).expect(404);
    await createur.post(`${API}/createur/quiz/${quiz.id}/soumettre`).expect(200);
    await createur.put(`${API}/createur/questions/${id}/temps`).send({ temps: 20 }).expect(404);
  });
});

describe('Réordonner les questions (BF-C02)', () => {
  it('applique le nouvel ordre', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 3) });
    const [a, b, c] = quiz.questions.map((q) => q.id);
    const res = await createur.put(`${API}/createur/quiz/${quiz.id}/ordre`).send({ questionIds: [c, a, b] }).expect(200);
    assert.deepEqual(res.body.map((q) => [q.ordre, q.id]), [[1, c], [2, a], [3, b]]);

    // Une nouvelle question se place toujours à la fin
    const { body } = await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send(QUESTIONS[3]).expect(201);
    assert.equal(body.ordre, 4);
  });

  it('une suppression renumérote les suivantes : pas de trou (15 questions numérotées jusqu’à 16)', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 4) });
    const [a, b, c, d] = quiz.questions.map((q) => q.id);
    await createur.delete(`${API}/createur/questions/${b}`).expect(204);
    const { body } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.deepEqual(body.questions.map((q) => [q.ordre, q.id]), [[1, a], [2, c], [3, d]]);
    const { body: nouvelle } = await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send(QUESTIONS[4]).expect(201);
    assert.equal(nouvelle.ordre, 4);
  });

  it('400 si la liste est incomplète, en double, étrangère ou mal formée', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 2) });
    const autre = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 1) });
    const [a, b] = quiz.questions.map((q) => q.id);
    const ordonner = (questionIds) => createur.put(`${API}/createur/quiz/${quiz.id}/ordre`).send({ questionIds });

    await ordonner([a]).expect(400);
    await ordonner([a, a]).expect(400);
    await ordonner([a, b, autre.questions[0].id]).expect(400);
    await ordonner([a, autre.questions[0].id]).expect(400);
    await ordonner(['abc', b]).expect(400);
    await ordonner('a,b').expect(400);
  });

  it("404 sur le quiz d'un autre, 409 si soumis", async () => {
    const quiz = await creerBrouillon(createur);
    const ids = quiz.questions.map((q) => q.id).reverse();
    await autreCreateur.put(`${API}/createur/quiz/${quiz.id}/ordre`).send({ questionIds: ids }).expect(404);
    await createur.post(`${API}/createur/quiz/${quiz.id}/soumettre`).expect(200);
    await createur.put(`${API}/createur/quiz/${quiz.id}/ordre`).send({ questionIds: ids }).expect(409);
  });
});

describe('Statistiques (BF-C05)', () => {
  it('parties, joueurs, scores et taux de réussite par question', async () => {
    const quiz = await creerQuizPublie(createur, admin);
    await jouer(quiz);                                         // 5/5
    await jouer(quiz, (q) => q.ordre === 1);                   // 1/5
    const { agent: joueur } = await creerCompte();
    await joueur.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);   // pas finie : ignorée

    const { body } = await createur.get(`${API}/createur/quiz/${quiz.id}/statistiques`).expect(200);
    assert.equal(body.titre, 'Les bases de JavaScript');
    assert.equal(body.statut, 'PUBLIE');
    assert.equal(body.parties, 2);
    assert.equal(body.partiesInvites, 2);
    assert.equal(body.joueurs, 0);                             // les invités ne sont pas des joueurs inscrits
    assert.ok(body.meilleurScore >= 500);
    assert.ok(body.scoreMoyen > 0 && body.scoreMoyen < body.meilleurScore);
    assert.deepEqual(body.questions.map((q) => [q.ordre, q.reponses, q.tauxReussite]),
      [[1, 2, 100], [2, 2, 50], [3, 2, 50], [4, 2, 50], [5, 2, 50]]);
  });

  it('rapport : toutes les parties terminées, invités compris, sans e-mail', async () => {
    const quiz = await creerQuizPublie(createur, admin);
    await jouer(quiz);
    await jouer(quiz, (q) => q.ordre <= 2);
    const { body } = await createur.get(`${API}/createur/quiz/${quiz.id}/parties`).expect(200);
    assert.equal(body.quiz.titre, 'Les bases de JavaScript');
    assert.deepEqual(body.parties.map((p) => [p.joueur, p.invite, p.bonnesReponses, p.nombreQuestions]),
      [['Invité', true, 5, 5], ['Invité', true, 2, 5]]);
    assert.ok(body.parties.every((p) => p.termineeLe && typeof p.dureeSecondes === 'number'));
    assert.doesNotMatch(JSON.stringify(body), /@/);
    await autreCreateur.get(`${API}/createur/quiz/${quiz.id}/parties`).expect(404);
  });

  it('un quiz jamais joué : des zéros, pas de null', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 1) });
    const { body } = await createur.get(`${API}/createur/quiz/${quiz.id}/statistiques`).expect(200);
    assert.equal(body.parties, 0);
    assert.equal(body.scoreMoyen, 0);
    assert.equal(body.questions[0].tauxReussite, 0);
  });

  it("404 pour le quiz d'un autre créateur, 403 pour un joueur", async () => {
    const quiz = await creerBrouillon(createur, { questions: [] });
    await autreCreateur.get(`${API}/createur/quiz/${quiz.id}/statistiques`).expect(404);
    const { agent: joueur } = await creerCompte();
    await joueur.get(`${API}/createur/quiz/${quiz.id}/statistiques`).expect(403);
  });
});

describe('Quiz déjà joué puis dépublié (correction d’un bug 500)', () => {
  it('409 au lieu de 500 pour supprimer ou modifier ce qui a été joué', async () => {
    const quiz = await creerQuizPublie(createur, admin);
    await jouer(quiz);
    await admin.patch(`${API}/admin/quiz/${quiz.id}`).send({ decision: 'depublier' }).expect(200);

    const question = quiz.questions[0];
    await createur.delete(`${API}/createur/questions/${question.id}`).expect(409);
    await createur.patch(`${API}/createur/questions/${question.id}`).send(QUESTIONS[0]).expect(409);
    await createur.delete(`${API}/createur/quiz/${quiz.id}`).expect(409);

    // On peut toujours ajouter une question et changer le titre
    await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send(QUESTIONS[1]).expect(201);
    await createur.patch(`${API}/createur/quiz/${quiz.id}`).send({ titre: 'Nouveau titre' }).expect(200);
  });
});

describe('Importer des questions (Excel, CSV)', () => {
  const vf = (enonce, vrai) => ({ type: 'VRAI_FAUX', enonce, reponses: [{ texte: 'Vrai', estCorrecte: vrai }, { texte: 'Faux', estCorrecte: !vrai }] });

  it('importe tout d’un coup, à la suite des questions existantes', async () => {
    const quiz = await creerBrouillon(createur, { questions: [] });
    const questions = [
      vf('HTML est un langage de programmation.', false),
      { type: 'QCM_UNIQUE', enonce: 'Quelle balise pour un lien ?', explication: 'a = anchor', reponses: [
        { texte: '<a>', estCorrecte: true }, { texte: '<link>', estCorrecte: false }, { texte: '<href>', estCorrecte: false }] },
      { type: 'QCM_MULTIPLE', enonce: 'Langages côté serveur ?', reponses: [
        { texte: 'PHP', estCorrecte: true }, { texte: 'Node.js', estCorrecte: true }, { texte: 'CSS', estCorrecte: false }] },
    ];
    const { body } = await createur.post(`${API}/createur/quiz/${quiz.id}/questions/import`).send({ questions }).expect(201);
    assert.equal(body.importees, 3);
    const { body: complet } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.deepEqual(complet.questions.map((q) => q.ordre), [1, 2, 3]);
  });

  it('une seule question invalide : rien n’est importé, et l’erreur dit laquelle', async () => {
    const quiz = await creerBrouillon(createur, { questions: [] });
    const { body } = await createur.post(`${API}/createur/quiz/${quiz.id}/questions/import`)
      .send({ questions: [vf('Correcte', true), { type: 'QCM_UNIQUE', enonce: 'Sans bonne réponse', reponses: [{ texte: 'a' }, { texte: 'b' }] }] })
      .expect(400);
    assert.match(body.erreur, /^Question 2 : /);
    const { body: complet } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.equal(complet.questions.length, 0);
    await createur.post(`${API}/createur/quiz/${quiz.id}/questions/import`).send({ questions: [] }).expect(400);
    await createur.post(`${API}/createur/quiz/${quiz.id}/questions/import`)
      .send({ questions: Array.from({ length: 201 }, (_, i) => vf(`Q${i}`, true)) }).expect(400);
  });

  it('200 questions avec du code passent (corps jusqu’à 2 Mo) ; le quiz d’un autre : 404', async () => {
    const quiz = await creerBrouillon(createur, { questions: [] });
    const lourdes = Array.from({ length: 200 }, (_, i) => ({ ...vf(`Que fait ce code n°${i} ?`, true), extraitCode: 'x'.repeat(4000) }));
    const { body } = await createur.post(`${API}/createur/quiz/${quiz.id}/questions/import`).send({ questions: lourdes }).expect(201);
    assert.equal(body.importees, 200);
    const { agent: autre } = await creerCompte('CREATEUR');
    await autre.post(`${API}/createur/quiz/${quiz.id}/questions/import`).send({ questions: [vf('x', true)] }).expect(404);
  });
});
