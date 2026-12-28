// Salle : déroulé modifiable avant le lancement, entrées fermées au lancement, reprise autorisée ; images envoyées
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, creerQuizPublie, creerBrouillon, viderBase, fermerConnexions, bonnesReponses, QUESTIONS } from './aide/api.js';
import { formatReel } from '../src/fonctionnalites/images/images.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082', 'hex');
let prof;
let autreProf;
let admin;
let publie;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  publie = await creerQuizPublie(prof, admin);
});
after(fermerConnexions);

const ouvrir = (corps) => prof.post(`${API}/createur/sessions`).send({ quizId: publie.id, ...corps }).expect(201).then((r) => r.body);
const entrer = (agent, code, nom) => agent.post(`${API}/sessions/${code}/participants`).send({ participant: nom }).set('User-Agent', UA);

describe('Salle d’attente', () => {
  it('le déroulé se change dans la salle, plus après le lancement', async () => {
    const s = await ouvrir({});
    const { body } = await prof.patch(`${API}/createur/sessions/${s.id}`).send({ ordreAleatoire: false, pilote: true }).expect(200);
    assert.deepEqual(body, { ordreAleatoire: false, pilote: true, sansCorrection: false, melanger: false });
    let { body: lu } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.deepEqual([lu.session.ordreAleatoire, lu.session.pilote], [false, true]);
    // À son rythme : « piloté » n'a pas de sens, il est remis à faux
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ ordreAleatoire: true }).expect(200);
    ({ body: lu } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200));
    assert.deepEqual([lu.session.ordreAleatoire, lu.session.pilote], [true, false]);
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ pilote: 'oui' }).expect(400);
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({}).expect(400);
    await autreProf.patch(`${API}/createur/sessions/${s.id}`).send({ ordreAleatoire: false }).expect(404);
    await entrer(invite(), s.code, 'Amina').expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ ordreAleatoire: false }).expect(409);
  });

  it('une fois le test lancé, un nouveau demande l’accès ; le professeur accepte ou refuse ; celui qui y était revient', async () => {
    const s = await ouvrir({});
    const amina = invite();
    await entrer(amina, s.code, 'Amina').expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const karim = invite();
    const { body } = await entrer(karim, s.code, 'Karim').expect(201);
    assert.equal(body.acces, 'EN_ATTENTE');
    assert.equal((await karim.get(`${API}/sessions/participant`).expect(200)).body.acces, 'EN_ATTENTE');
    assert.equal((await karim.post(`${API}/sessions/participant/commencer`).expect(409)).body.code, 'ACCES_EN_ATTENTE');
    // Le professeur voit la demande ; les autres élèves ne voient pas encore Karim
    let { body: lu } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(lu.participants.find((p) => p.nom === 'Karim').statut, 'DEMANDE');
    assert.ok(!(await amina.get(`${API}/sessions/participant`)).body.participants.some((p) => p.nom === 'Karim'));
    await autreProf.post(`${API}/createur/sessions/${s.id}/participants/${body.participantId}/acces`).send({ decision: 'ACCEPTE' }).expect(404);
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${body.participantId}/acces`).send({ decision: 'PEUT-ETRE' }).expect(400);
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${body.participantId}/acces`).send({ decision: 'ACCEPTE' }).expect(204);
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${body.participantId}/acces`).send({ decision: 'ACCEPTE' }).expect(409);
    assert.equal((await karim.get(`${API}/sessions/participant`)).body.acces, null);
    await karim.post(`${API}/sessions/participant/commencer`).expect(201);
    // Refusé : il ne commence pas
    const yanis = invite();
    const { body: y } = await entrer(yanis, s.code, 'Yanis').expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${y.participantId}/acces`).send({ decision: 'REFUSE' }).expect(204);
    assert.equal((await yanis.get(`${API}/sessions/participant`)).body.acces, 'REFUSE');
    assert.equal((await yanis.post(`${API}/sessions/participant/commencer`).expect(403)).body.code, 'ACCES_REFUSE');
    ({ body: lu } = await prof.get(`${API}/createur/sessions/${s.id}`));
    assert.equal(lu.participants.find((p) => p.nom === 'Yanis').statut, 'REFUSE');
    // Retardataires acceptés d'office : on entre sans demander
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ retardataires: true }).expect(200);
    assert.equal((await entrer(invite(), s.code, 'Retardataire').expect(201)).body.acces, null);
    assert.equal((await entrer(amina, s.code, 'Amina 2').expect(409)).body.code, 'DEJA_DANS_LA_SESSION');
    await amina.post(`${API}/sessions/participant/commencer`).expect(201);
  });
});

describe('Reprise autorisée par le professeur (connexion perdue)', () => {
  it('session surveillée : rouvrir le test ne compte pas comme un écart ; un exclu revient', async () => {
    const s = await ouvrir({ surveillee: true });
    const amina = invite();
    const { body: j } = await entrer(amina, s.code, 'Amina').expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${j.participantId}/reprise`).expect(409);   // pas encore commencé
    await prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const { body: d } = await amina.post(`${API}/sessions/participant/commencer`).expect(201);

    // Connexion perdue, page rouverte : avec l'autorisation, pas d'écart
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${j.participantId}/reprise`).expect(204);
    const { body: r } = await amina.post(`${API}/sessions/participant/commencer`).expect(200);
    assert.equal(r.reprise, true);
    let { body: hote } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(hote.participants[0].statut, 'EN_COURS');
    assert.equal(hote.participants[0].incidents.length, 0);

    // Exclu (sans même demander à revenir) : le professeur l'autorise, il reprend et avance
    await amina.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(200);
    ({ body: hote } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200));
    assert.equal(hote.participants[0].statut, 'EXCLU');
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${j.participantId}/reprise`).expect(204);
    const { body: e } = await amina.get(`${API}/sessions/participant`).expect(200);
    assert.deepEqual([e.exclu, e.retour], [false, 'ACCEPTE']);
    const { body: reprise } = await amina.post(`${API}/sessions/participant/commencer`).expect(200);
    const q = reprise.question;
    const { body: rep } = await amina.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: q.id, reponseIds: bonnesReponses(publie, q.id) }).expect(200);
    assert.equal(rep.correcte, true);
    await autreProf.post(`${API}/createur/sessions/${s.id}/participants/${j.participantId}/reprise`).expect(404);
  });
});

describe('Images des questions', () => {
  it('reconnaît le vrai format par ses premiers octets', () => {
    assert.equal(formatReel(PNG), 'image/png');
    assert.equal(formatReel(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
    assert.equal(formatReel(Buffer.from('RIFF0000WEBPVP8 ', 'latin1')), 'image/webp');
    assert.equal(formatReel(Buffer.from('<svg onload=alert(1)>')), null);
  });

  it('un professeur envoie une image, elle sert dans une question et se lit sans compte', async () => {
    const { body } = await prof.post(`${API}/createur/images`).set('Content-Type', 'image/png').send(PNG).expect(201);
    assert.match(body.url, /^\/api\/v1\/images\/[0-9a-f-]{36}$/);
    const lu = await invite().get(body.url.replace('/api/v1', API)).expect(200);
    assert.equal(lu.headers['content-type'], 'image/png');
    assert.equal(lu.headers['x-content-type-options'], 'nosniff');
    assert.ok(Buffer.from(lu.body).equals(PNG));
    const brouillon = await creerBrouillon(prof, { questions: [QUESTIONS[0]] });
    const { body: q } = await prof.post(`${API}/createur/quiz/${brouillon.id}/questions`).send({ ...QUESTIONS[0], image: body.url }).expect(201);
    assert.equal(q.image, body.url);
    await prof.post(`${API}/createur/quiz/${brouillon.id}/questions`).send({ ...QUESTIONS[0], image: '/api/v1/images/../secret' }).expect(400);
  });

  it('refuse : faux format, type annoncé différent, élève, trop gros', async () => {
    await prof.post(`${API}/createur/images`).set('Content-Type', 'image/png').send(Buffer.from('<svg onload=alert(1)>')).expect(400);
    await prof.post(`${API}/createur/images`).set('Content-Type', 'image/jpeg').send(PNG).expect(400);
    await prof.post(`${API}/createur/images`).set('Content-Type', 'image/svg+xml').send(Buffer.from('<svg/>')).expect(400);
    await invite().post(`${API}/createur/images`).set('Content-Type', 'image/png').send(PNG).expect(401);
    await prof.post(`${API}/createur/images`).set('Content-Type', 'image/png').send(Buffer.concat([PNG, Buffer.alloc(1024 * 1024)])).expect(413);
    await invite().get(`${API}/images/pas-un-id`).expect(404);
  });
});
