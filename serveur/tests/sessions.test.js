import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, invite, creerCompte, creerBrouillon, creerQuizPublie, bonnesReponses, viderBase, fermerConnexions,
} from './aide/api.js';
import { typeAppareil } from '../src/fonctionnalites/parties/parties.service.js';

const UA = {
  ORDINATEUR: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36',
  TELEPHONE: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36',
  TABLETTE: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36',
  IPAD: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
};

let admin;
let prof;
let autreProf;
let brouillon;
let publie;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  brouillon = await creerBrouillon(prof, { titre: 'Diagrammes UML' });
  publie = await creerQuizPublie(prof, admin);
});
after(fermerConnexions);

const lancer = (corps) => prof.post(`${API}/createur/sessions`).send(corps);
const rejoindre = (agent, code, participant, ua = UA.ORDINATEUR, appareil) =>
  agent.post(`${API}/parties/session`).set('User-Agent', ua).send({ code, participant, appareil });

describe('Type d’appareil', () => {
  it('reconnaît ordinateur, téléphone, tablette Android et iPad (qui se présente comme un Mac)', () => {
    assert.equal(typeAppareil(UA.ORDINATEUR), 'ORDINATEUR');
    assert.equal(typeAppareil(UA.TELEPHONE), 'TELEPHONE');
    assert.equal(typeAppareil(UA.TABLETTE), 'TABLETTE');
    assert.equal(typeAppareil(UA.IPAD), 'ORDINATEUR');
    assert.equal(typeAppareil(UA.IPAD, 'TABLETTE'), 'TABLETTE');
    assert.equal(typeAppareil(UA.ORDINATEUR, 'TABLETTE'), 'ORDINATEUR');      // un PC ne peut pas se dire tablette
    assert.equal(typeAppareil(UA.TELEPHONE, 'ORDINATEUR'), 'TELEPHONE');      // ni un téléphone, ordinateur
  });
});

describe('Lancer une session (professeur)', () => {
  it('un code à 6 chiffres, même pour un brouillon ; le quiz d’un autre : 404', async () => {
    const { body } = await lancer({ quizId: brouillon.id }).expect(201);
    assert.match(body.code, /^[0-9]{6}$/);
    await autreProf.post(`${API}/createur/sessions`).send({ quizId: brouillon.id }).expect(404);
    await autreProf.get(`${API}/createur/sessions/${body.id}`).expect(404);
    await invite().post(`${API}/createur/sessions`).send({ quizId: brouillon.id }).expect(401);
  });

  it('400 : appareils vides ou inconnus, surveillance qui n’est pas un booléen', async () => {
    await lancer({ quizId: brouillon.id, appareils: [] }).expect(400);
    await lancer({ quizId: brouillon.id, appareils: ['CONSOLE'] }).expect(400);
    await lancer({ quizId: brouillon.id, surveillee: 'oui' }).expect(400);
  });
});

describe('Rejoindre sans compte', () => {
  it('avec le code et un nom ; le professeur voit les participants en direct', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const { body: infos } = await invite().get(`${API}/sessions/${s.code}`).expect(200);
    assert.equal(infos.nombreQuestions, 5);

    const agent = invite();
    const { body: depart } = await rejoindre(agent, s.code, 'Amina B.').expect(201);
    let question = depart.question;
    while (question) {
      ({ body: { questionSuivante: question } } = await agent.post(`${API}/parties/${depart.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: bonnesReponses(publie, question.id) }).expect(200));
    }
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants.length, 1);
    assert.equal(live.participants[0].nom, 'Amina B.');
    assert.equal(live.participants[0].statut, 'TERMINE');
    assert.equal(live.participants[0].appareil, 'ORDINATEUR');
    assert.equal(live.participants[0].bonnesReponses, 5);

    // Une partie de session n'entre pas dans le classement public
    const { body: classement } = await invite().get(`${API}/quiz/${publie.id}/classement`).expect(200);
    assert.equal(classement.classement.length, 0);
  });

  it('404 code inconnu ; 400 nom invalide ; 409 nom déjà pris', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    await invite().get(`${API}/sessions/000000`).expect(404);
    await rejoindre(invite(), 'abc', 'Lina').expect(404);
    await rejoindre(invite(), s.code, '=CMD()').expect(400);
    await rejoindre(invite(), s.code, 'x').expect(400);
    await rejoindre(invite(), s.code, 'Yanis').expect(201);
    const res = await rejoindre(invite(), s.code, 'yanis').expect(409);
    assert.equal(res.body.code, 'NOM_PRIS');
  });

  it('seulement sur les appareils choisis par le professeur', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id, appareils: ['TELEPHONE'] }).expect(201);
    const refus = await rejoindre(invite(), s.code, 'Sur PC', UA.ORDINATEUR).expect(403);
    assert.equal(refus.body.code, 'APPAREIL_INTERDIT');
    await rejoindre(invite(), s.code, 'Sur tablette', UA.TABLETTE).expect(403);
    await rejoindre(invite(), s.code, 'Sur telephone', UA.TELEPHONE).expect(201);

    const { body: t } = await lancer({ quizId: brouillon.id, appareils: ['TABLETTE'] }).expect(201);
    await rejoindre(invite(), t.code, 'Sur iPad', UA.IPAD, 'TABLETTE').expect(201);
  });

  it('la partie reste liée au navigateur : un autre navigateur ne peut pas répondre à sa place', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    const { body: d } = await rejoindre(invite(), s.code, 'Sara').expect(201);
    await invite().post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: [] }).expect(404);
  });
});

describe('Session surveillée et fermeture', () => {
  it('surveillée : un écart exclut le participant, le professeur le voit', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id, surveillee: true }).expect(201);
    const agent = invite();
    const { body: d } = await rejoindre(agent, s.code, 'Omar').expect(201);
    await agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(200);
    const res = await agent.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: [] }).expect(409);
    assert.equal(res.body.code, 'EXCLU');
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants[0].statut, 'EXCLU');
    assert.deepEqual(live.participants[0].incidents.map((i) => i.type), ['ONGLET_CACHE']);
  });

  it('non surveillée : pas d’incident possible', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    const agent = invite();
    const { body: d } = await rejoindre(agent, s.code, 'Libre').expect(201);
    await agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(404);
  });

  it('fermer : plus personne ne rejoint, les parties en cours s’arrêtent', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    await rejoindre(invite(), s.code, 'Ines').expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/fermer`).expect(204);
    await rejoindre(invite(), s.code, 'Trop tard').expect(404);
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants[0].statut, 'TERMINE');
    await prof.post(`${API}/createur/sessions/${s.id}/fermer`).expect(409);
  });
});
