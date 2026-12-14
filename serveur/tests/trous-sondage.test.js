// Texte à trous (un mot par trou) et sondage (hors score)
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, invite, creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions, QUESTIONS,
} from './aide/api.js';
import { decouper, trouJuste } from '../src/trous.js';

const TROUS = (enonce) => ({ type: 'TROUS', enonce });
const SONDAGE = (enonce, ...choix) => ({ type: 'SONDAGE', enonce, reponses: choix.map((texte) => ({ texte })) });
const QS = [
  TROUS('HTTPS utilise le port [443] et HTTP le port [80].'),
  TROUS('En Java, une classe [implements] une interface et [extends] une classe.'),
  TROUS('Le patron [Strategy] délègue au [Context|Contexte].'),
  SONDAGE('Quel langage préférez-vous ?', 'JavaScript', 'Python', 'Java'),
  QUESTIONS[0],
];

let createur;
let admin;
let quiz;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
  quiz = await creerQuizPublie(createur, admin, { questions: QS, titre: 'Trous et sondage' });
});
after(fermerConnexions);

describe('Texte à trous : découper l’énoncé', () => {
  it('les mots entre crochets deviennent des trous, avec leurs variantes', () => {
    assert.deepEqual(decouper('Le port [443] et [Context | Contexte].'), { enonce: 'Le port ___ et ___.', trous: [['443'], ['Context', 'Contexte']] });
    assert.ok(decouper('Aucun trou').erreur);
    assert.ok(decouper('Un [ ] vide').erreur);
    assert.ok(decouper('Déjà ___ écrit [x]').erreur);
    assert.ok(decouper('[a][b][c][d][e][f][g]').erreur);
    assert.ok(decouper('Pas fermé [abc').erreur);
    assert.ok(trouJuste('Context|Contexte', ' contexte. '));
    assert.ok(!trouJuste('Context|Contexte', ''));
  });

  it('la question est créée avec des ___ et une réponse par trou, dans l’ordre', () => {
    const q = quiz.questions[0];
    assert.equal(q.enonce, 'HTTPS utilise le port ___ et HTTP le port ___.');
    assert.deepEqual(q.reponses.map((r) => r.texte), ['443', '80']);
    assert.deepEqual(quiz.questions[2].reponses.map((r) => r.texte), ['Strategy', 'Context|Contexte']);
  });

  it('400 : pas de trou, trou vide', async () => {
    const brouillon = await creerBrouillon(createur, { questions: [QUESTIONS[0]] });
    const ajouter = (q) => createur.post(`${API}/createur/quiz/${brouillon.id}/questions`).send(q);
    await ajouter(TROUS('Aucun trou ici')).expect(400);
    await ajouter(TROUS('Un trou [] vide')).expect(400);
    await ajouter(SONDAGE('Un seul choix ?', 'Oui')).expect(400);
    await ajouter(TROUS('Un [seul] trou')).expect(201);
  });
});

describe('Jouer : trous et sondage', () => {
  it('trous : juste si tous les mots sont bons ; sondage : 0 point et hors score', async () => {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    let question = body.question;
    const par = {};
    let choixSondage;
    while (question) {
      let corps;
      if (question.type === 'TROUS') {
        assert.deepEqual(question.reponses, []);                  // les mots ne partent jamais
        assert.ok(!question.enonce.includes('443') || !question.enonce.includes('['));
        corps = {
          'HTTPS utilise le port ___ et HTTP le port ___.': { textes: ['443', '8080'] },        // un trou faux
          'En Java, une classe ___ une interface et ___ une classe.': { textes: ['IMPLEMENTS', 'extends'] },
          'Le patron ___ délègue au ___.': { textes: ['strategy', 'le contexte'] },               // « le » en trop
        }[question.enonce];
      } else if (question.type === 'SONDAGE') {
        assert.equal(question.reponses.length, 3);
        choixSondage = question.reponses[1].id;
        corps = { reponseIds: [choixSondage] };
      } else {
        const q = quiz.questions.find((x) => x.id === question.id);
        corps = { reponseIds: q.reponses.filter((r) => r.estCorrecte).map((r) => r.id) };
      }
      const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`).send({ questionId: question.id, ...corps }).expect(200);
      par[question.enonce] = r;
      question = r.questionSuivante;
    }
    assert.equal(par['HTTPS utilise le port ___ et HTTP le port ___.'].correcte, false);
    assert.equal(par['En Java, une classe ___ une interface et ___ une classe.'].correcte, true);
    assert.deepEqual(par['En Java, une classe ___ une interface et ___ une classe.'].reponsesAcceptees, ['implements', 'extends']);
    assert.equal(par['Le patron ___ délègue au ___.'].correcte, false);
    assert.equal(par['Quel langage préférez-vous ?'].correcte, null);
    assert.equal(par['Quel langage préférez-vous ?'].points, 0);

    const { body: res } = await agent.get(`${API}/parties/${body.partieId}/resultat`).expect(200);
    assert.equal(res.nombreQuestions, 4);                  // le sondage ne compte pas
    assert.equal(res.bonnesReponses, 2);
    const trou = res.questions.find((q) => q.type === 'TROUS' && !q.correcte && q.enonce.startsWith('HTTPS'));
    assert.equal(trou.texteSaisi, JSON.stringify(['443', '8080']));
    const sondage = res.questions.find((q) => q.type === 'SONDAGE');
    assert.equal(sondage.correcte, null);
    assert.deepEqual(sondage.reponses.filter((r) => r.choisie).map((r) => r.id), [choixSondage]);
  });

  it('400 : mauvais nombre de mots, deux choix au sondage', async () => {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    const q = body.question;
    const envoyer = (corps) => agent.post(`${API}/parties/${body.partieId}/reponses`).send({ questionId: q.id, ...corps });
    if (q.type === 'TROUS') {
      await envoyer({ textes: ['un', 'deux', 'trois'] }).expect(400);
      await envoyer({ textes: ['x'.repeat(101), 'b'] }).expect(400);
    } else if (q.type === 'SONDAGE') {
      await envoyer({ reponseIds: q.reponses.slice(0, 2).map((r) => r.id) }).expect(400);
    }
    await envoyer({ textes: 'pas un tableau' }).expect(400);
  });
});

describe('Session en direct : trous et sondage', () => {
  it('trous cachés pendant la question ; le sondage montre la répartition, sans juste ni faux', async () => {
    const { body: s } = await createur.post(`${API}/createur/sessions`).send({ quizId: quiz.id, ordreAleatoire: false }).expect(201);
    const eleve = invite();
    await eleve.post(`${API}/sessions/${s.code}/participants`).send({ participant: 'Élève 1' })
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36').expect(201);
    await createur.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const partieId = (await eleve.post(`${API}/sessions/participant/commencer`).expect(201)).body.partieId;
    const lire = async () => (await eleve.get(`${API}/sessions/participant/direct`).expect(200)).body.direct;
    const suivante = () => createur.post(`${API}/createur/sessions/${s.id}/suivante`);

    // Question 1 : trous
    let vue = await lire();
    assert.deepEqual(vue.question.reponses, []);
    await eleve.post(`${API}/parties/${partieId}/reponses`).send({ questionId: vue.question.id, textes: ['443', '80'] }).expect(200);
    vue = await lire();
    assert.equal(vue.phase, 'CORRECTION');
    assert.equal(vue.moi.correcte, true);
    assert.deepEqual(vue.question.reponses.map((r) => [r.texte, r.choisiePar]), [['443', 1], ['80', 1]]);

    // Jusqu'au sondage (question 4)
    while (vue.rang < 4) {
      await suivante();
      vue = await lire();
      if (vue.phase === 'CLASSEMENT') { await suivante(); vue = await lire(); }
    }
    assert.equal(vue.question.reponses.length, 3);
    await eleve.post(`${API}/parties/${partieId}/reponses`).send({ questionId: vue.question.id, reponseIds: [vue.question.reponses[0].id] }).expect(200);
    vue = await lire();
    assert.equal(vue.phase, 'CORRECTION');
    assert.equal(vue.moi.correcte, null);
    assert.deepEqual(vue.question.reponses.map((r) => [r.estCorrecte, r.choisiePar]), [[false, 1], [false, 0], [false, 0]]);
  });
});
