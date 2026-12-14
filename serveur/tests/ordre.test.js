// Question « Remettre dans l'ordre » : l'élève reçoit les éléments mélangés et les range
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, invite, creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions, QUESTIONS,
} from './aide/api.js';
import { melanger } from '../src/ordre.js';

const ORDRE = (enonce, ...elements) => ({ type: 'ORDRE', enonce, reponses: elements.map((texte) => ({ texte })) });
const ORDRES = [
  ORDRE('Les couches TCP/IP, de la plus basse à la plus haute', 'Accès réseau', 'Internet', 'Transport', 'Application'),
  ORDRE('Le cycle d’une requête HTTP', 'Résolution DNS', 'Connexion TCP', 'Envoi de la requête', 'Réponse du serveur'),
  ORDRE('Les étapes d’un pentest', 'Reconnaissance', 'Scan', 'Exploitation', 'Rapport'),
  ORDRE('Du plus petit au plus grand', 'bit', 'octet', 'kilo-octet'),
  ORDRE('Git, dans l’ordre', 'git add', 'git commit', 'git push'),
];

let createur;
let admin;
let quiz;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
  quiz = await creerQuizPublie(createur, admin, { questions: ORDRES, titre: 'Ordre' });
});
after(fermerConnexions);

// Le bon ordre d'une question, d'après la création
const bonOrdre = (questionId) => quiz.questions.find((q) => q.id === questionId).reponses.map((r) => r.id);

describe('Remettre dans l’ordre : mélanger', () => {
  it('jamais le bon ordre, toujours le même mélange pour la même graine', () => {
    const elements = ['a', 'b', 'c'].map((id) => ({ id }));
    for (let i = 0; i < 200; i++) {
      const m = melanger(elements, `graine-${i}`);
      assert.notDeepEqual(m.map((e) => e.id), ['a', 'b', 'c']);
      assert.deepEqual(m, melanger(elements, `graine-${i}`));
      assert.deepEqual([...m].map((e) => e.id).sort(), ['a', 'b', 'c']);
    }
  });
});

describe('Remettre dans l’ordre : créer la question', () => {
  it('les éléments gardent l’ordre donné, tous « corrects »', async () => {
    const q = quiz.questions[0];
    assert.equal(q.type, 'ORDRE');
    assert.deepEqual(q.reponses.map((r) => r.texte), ['Accès réseau', 'Internet', 'Transport', 'Application']);
    assert.ok(q.reponses.every((r) => r.estCorrecte));
    // relu depuis la base : toujours le même ordre
    const { body } = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.deepEqual(body.questions[0].reponses.map((r) => r.texte), ['Accès réseau', 'Internet', 'Transport', 'Application']);
  });

  it('400 : un seul élément, plus de 6, ou deux identiques', async () => {
    const brouillon = await creerBrouillon(createur, { questions: [QUESTIONS[0]] });
    const ajouter = (q) => createur.post(`${API}/createur/quiz/${brouillon.id}/questions`).send(q);
    await ajouter(ORDRE('Un ?', 'a')).expect(400);
    await ajouter(ORDRE('Sept ?', 'a', 'b', 'c', 'd', 'e', 'f', 'g')).expect(400);
    await ajouter(ORDRE('Doublon ?', 'a', 'A ')).expect(400);
    await ajouter(ORDRE('Deux ?', 'a', 'b')).expect(201);
  });
});

describe('Remettre dans l’ordre : jouer', () => {
  it('reçu mélangé ; juste seulement dans le bon ordre complet ; la correction garde l’ordre de l’élève', async () => {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    let question = body.question;
    let k = 0;
    const par = {};
    while (question) {
      const bon = bonOrdre(question.id);
      assert.notDeepEqual(question.reponses.map((r) => r.id), bon);           // jamais déjà rangé
      assert.equal(question.reponses[0].estCorrecte, undefined);
      assert.equal(question.reponses[0].rang, undefined);
      // une question sur deux : le bon ordre ; sinon, les deux premiers inversés
      const envoye = k % 2 === 0 ? bon : [bon[1], bon[0], ...bon.slice(2)];
      const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: envoye }).expect(200);
      par[question.id] = { juste: k % 2 === 0, r, envoye };
      assert.equal(r.correcte, k % 2 === 0);
      assert.deepEqual(r.bonnesReponses, bon);
      question = r.questionSuivante;
      k++;
    }
    const { body: detail } = await agent.get(`${API}/parties/${body.partieId}/resultat`).expect(200);
    const faux = detail.questions.find((q) => !q.correcte);
    const id = Object.keys(par).find((x) => !par[x].juste && bonOrdre(x)[0] === faux.reponses[0].id);
    // les réponses arrivent dans le bon ordre, avec la position donnée par l'élève
    assert.deepEqual(faux.reponses.map((r) => r.id), bonOrdre(id));
    assert.deepEqual(faux.reponses.map((r) => r.position), [2, 1, ...faux.reponses.slice(2).map((_, i) => i + 3)]);
  });

  it('jamais reçu dans le bon ordre, sur 30 parties (le hasard de la base ne compte pas)', async () => {
    for (let n = 0; n < 30; n++) {
      const agent = invite();
      const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
      assert.notDeepEqual(body.question.reponses.map((r) => r.id), bonOrdre(body.question.id));
    }
  });

  it('400 : un élément manquant, en double ou d’une autre question', async () => {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    const bon = bonOrdre(body.question.id);
    const envoyer = (reponseIds) => agent.post(`${API}/parties/${body.partieId}/reponses`).send({ questionId: body.question.id, reponseIds });
    await envoyer(bon.slice(1)).expect(400);
    await envoyer([bon[0], ...bon.slice(0, -1)]).expect(400);
    const autre = quiz.questions.find((q) => q.id !== body.question.id).reponses[0].id;
    await envoyer([autre, ...bon.slice(1)]).expect(400);
    // rien envoyé (temps écoulé) : faux, sans erreur
    const { body: r } = await envoyer([]).expect(200);
    assert.equal(r.correcte, false);
  });
});

describe('Remettre dans l’ordre : session en direct', () => {
  it('mélangé pendant la question (le même à chaque rafraîchissement), puis le bon ordre et le nombre de justes', async () => {
    const { body: s } = await createur.post(`${API}/createur/sessions`).send({ quizId: quiz.id, ordreAleatoire: false }).expect(201);
    const eleve = invite();
    await eleve.post(`${API}/sessions/${s.code}/participants`).send({ participant: 'Élève 1' })
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36').expect(201);
    await createur.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const partieId = (await eleve.post(`${API}/sessions/participant/commencer`).expect(201)).body.partieId;

    const vue1 = (await eleve.get(`${API}/sessions/participant/direct`).expect(200)).body.direct;
    const vue2 = (await eleve.get(`${API}/sessions/participant/direct`).expect(200)).body.direct;
    const bon = bonOrdre(vue1.question.id);
    assert.notDeepEqual(vue1.question.reponses.map((r) => r.id), bon);
    assert.deepEqual(vue1.question.reponses, vue2.question.reponses);

    await eleve.post(`${API}/parties/${partieId}/reponses`).send({ questionId: vue1.question.id, reponseIds: bon }).expect(200);
    const apres = (await eleve.get(`${API}/sessions/participant/direct`).expect(200)).body.direct;
    assert.equal(apres.phase, 'CORRECTION');
    assert.equal(apres.moi.correcte, true);
    assert.deepEqual(apres.moi.choix, bon);
    assert.deepEqual(apres.question.reponses.map((r) => r.id), bon);
    assert.equal(apres.justes, 1);
  });
});
