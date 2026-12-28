// Déroulé « chacun à son rythme, sans correction » : l'élève avance seul, sans voir juste/faux ni ses points ;
// image commune à tout le quiz, renvoyée avec le quiz ; virgule ou point décimal dans une réponse tapée
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, creerQuizPublie, creerBrouillon, viderBase, fermerConnexions, bonnesReponses } from './aide/api.js';
import { normaliser } from '../src/reponseCourte.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082', 'hex');
let prof;
let autreProf;
let admin;
let publie;
let image;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  ({ body: { url: image } } = await prof.post(`${API}/createur/images`).set('Content-Type', 'image/png').send(PNG).expect(201));
  publie = await creerQuizPublie(prof, admin, { image });
});
after(fermerConnexions);

const entrer = (agent, code, nom) => agent.post(`${API}/sessions/${code}/participants`).send({ participant: nom }).set('User-Agent', UA);

describe('Image commune au quiz', () => {
  it('le professeur l’ajoute une fois, la retire ; seule une image envoyée est acceptée', async () => {
    const brouillon = await creerBrouillon(prof);
    const { body } = await prof.patch(`${API}/createur/quiz/${brouillon.id}`).send({ image }).expect(200);
    assert.equal(body.image, image);
    await prof.patch(`${API}/createur/quiz/${brouillon.id}`).send({ image: 'https://exemple.com/a.png' }).expect(400);
    await prof.patch(`${API}/createur/quiz/${brouillon.id}`).send({ image: 12 }).expect(400);
    const { body: lu } = await prof.get(`${API}/createur/quiz/${brouillon.id}`).expect(200);
    assert.equal((lu.quiz ?? lu).image, image);
    // Modifier un autre champ ne l'efface pas
    const { body: titre } = await prof.patch(`${API}/createur/quiz/${brouillon.id}`).send({ titre: 'Quiz avec schéma' }).expect(200);
    assert.equal(titre.image, image);
    const { body: retire } = await prof.patch(`${API}/createur/quiz/${brouillon.id}`).send({ image: null }).expect(200);
    assert.equal(retire.image, null);
    const cree = await creerBrouillon(prof, { image });
    assert.equal(cree.image, image);
  });

  it('le joueur la reçoit avec le quiz, au départ et en reprenant la partie', async () => {
    const joueur = invite();
    const { body: depart } = await joueur.post(`${API}/parties`).send({ quizId: publie.id }).expect(201);
    assert.equal(depart.quiz.image, image);
    const { body: etat } = await joueur.get(`${API}/parties/${depart.partieId}`).expect(200);
    assert.equal(etat.quiz.image, image);
  });
});

describe('Chacun à son rythme, sans correction', () => {
  it('pendant le quiz : ni juste/faux, ni points ; à la fin : le score, sans la correction', async () => {
    const { body: s } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id, sansCorrection: true }).expect(201);
    let { body: lu } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(lu.session.sansCorrection, true);
    assert.equal(lu.session.ordreAleatoire, true);
    const eleve = invite();
    await entrer(eleve, s.code, 'Nora').expect(201);
    const { body: salle } = await eleve.get(`${API}/sessions/participant`).expect(200);
    assert.equal(salle.session.examen, true);
    assert.equal(salle.session.sansCorrection, true);
    await prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const { body: depart } = await eleve.post(`${API}/sessions/participant/commencer`).expect(201);
    assert.equal(depart.quiz.image, image);
    let question = depart.question;
    let r;
    while (question) {
      ({ body: r } = await eleve.post(`${API}/parties/${depart.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: bonnesReponses(publie, question.id) }).expect(200));
      assert.equal(r.correcte, undefined);
      assert.equal(r.points, undefined);
      assert.equal(r.score, undefined);
      question = r.questionSuivante;
    }
    assert.equal(r.terminee, true);
    const { body: resultat } = await eleve.get(`${API}/parties/${depart.partieId}/resultat`).expect(200);
    assert.equal(resultat.examen, true);
    assert.deepEqual(resultat.questions, []);
    assert.ok(resultat.score > 0);
    // Le professeur, lui, voit tout
    ({ body: lu } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200));
    assert.ok(lu.participants.find((p) => p.nom === 'Nora').score > 0);
  });

  it('se choisit aussi dans la salle d’attente ; en direct, « sans correction » n’a pas de sens', async () => {
    const { body: s } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id }).expect(201);
    let { body } = await prof.patch(`${API}/createur/sessions/${s.id}`).send({ ordreAleatoire: true, pilote: false, sansCorrection: true }).expect(200);
    assert.deepEqual(body, { ordreAleatoire: true, pilote: false, sansCorrection: true, melanger: false });
    ({ body } = await prof.patch(`${API}/createur/sessions/${s.id}`).send({ ordreAleatoire: false }).expect(200));
    assert.equal(body.sansCorrection, false);
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ sansCorrection: 'oui' }).expect(400);
    await autreProf.patch(`${API}/createur/sessions/${s.id}`).send({ sansCorrection: true }).expect(404);
    const { body: direct } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id, ordreAleatoire: false, sansCorrection: true }).expect(201);
    const { body: lu } = await prof.get(`${API}/createur/sessions/${direct.id}`).expect(200);
    assert.equal(lu.session.sansCorrection, false);
    await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id, sansCorrection: 1 }).expect(400);
  });

  it('une session ordinaire garde la correction et les points', async () => {
    const { body: s } = await prof.post(`${API}/createur/sessions`).send({ quizId: publie.id }).expect(201);
    const eleve = invite();
    await entrer(eleve, s.code, 'Yanis').expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const { body: depart } = await eleve.post(`${API}/sessions/participant/commencer`).expect(201);
    const { body: r } = await eleve.post(`${API}/parties/${depart.partieId}/reponses`)
      .send({ questionId: depart.question.id, reponseIds: bonnesReponses(publie, depart.question.id) }).expect(200);
    assert.equal(r.correcte, true);
    assert.ok(r.score > 0);
  });
});

describe('Virgule ou point décimal', () => {
  it('0,667 et 0.667 se valent dans une réponse tapée, sans toucher aux autres virgules', () => {
    assert.equal(normaliser('0,667'), normaliser('0.667'));
    assert.equal(normaliser(' 3,14. '), '3.14');
    assert.equal(normaliser('Paris, France'), 'paris, france');
    assert.equal(normaliser('1,2,3'), '1.2.3');
  });
});
