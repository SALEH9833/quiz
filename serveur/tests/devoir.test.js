import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, UUID_INCONNU, invite, creerCompte, creerBrouillon, bonnesReponses, viderBase, fermerConnexions, requete,
} from './aide/api.js';

let prof;
let autreProf;
let quiz;

before(async () => {
  await viderBase();
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  quiz = await creerBrouillon(prof, { titre: 'Devoir de JavaScript' });
});
after(fermerConnexions);

const dans = (heures) => new Date(Date.now() + heures * 3600_000).toISOString();
const donnerDevoir = (corps) => prof.post(`${API}/createur/sessions`).send({ quizId: quiz.id, devoir: true, ...corps });
const rejoindre = (agent, code, participant) => agent.post(`${API}/sessions/${code}/participants`).send({ participant });
const commencer = (agent) => agent.post(`${API}/sessions/participant/commencer`);
// La date limite est passée (on la recule en base, sans attendre)
const depasser = (session) => requete(`UPDATE session SET echeance = now() - interval '1 minute' WHERE id = $1`, [session.id]);

// Répond juste à la question en cours de la partie
function repondre(agent, partie, question) {
  return agent.post(`${API}/parties/${partie}/reponses`).send({ questionId: question.id, reponseIds: bonnesReponses(quiz, question.id) });
}

describe('Devoir à la maison : donner le devoir', () => {
  it('ouvert tout de suite, chacun à son rythme, avec une date limite', async () => {
    const echeance = dans(48);
    const { body: s } = await donnerDevoir({ echeance, ordreAleatoire: false, pilote: true }).expect(201);
    const { body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(body.session.devoir, true);
    assert.equal(new Date(body.session.echeance).toISOString(), echeance);
    assert.equal(body.session.etape, 'EN_COURS');                 // pas de salle d'attente
    assert.equal(body.session.ordreAleatoire, true);              // jamais en direct
    assert.equal(body.session.pilote, false);
    const { body: infos } = await invite().get(`${API}/sessions/${s.code}`).expect(200);
    assert.equal(infos.devoir, true);
    assert.equal(infos.demandeAcces, false);
  });

  it('sans date limite : le devoir reste ouvert', async () => {
    const { body: s } = await donnerDevoir({ echeance: null }).expect(201);
    const { body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(body.session.echeance, null);
    assert.equal(body.session.delaiDepasse, false);
  });

  it('400 : date illisible, déjà passée ou dans plus d’un an', async () => {
    await donnerDevoir({ echeance: 'demain' }).expect(400);
    await donnerDevoir({ echeance: dans(-1) }).expect(400);
    await donnerDevoir({ echeance: dans(24 * 400) }).expect(400);
    await donnerDevoir({ devoir: 'oui' }).expect(400);
  });
});

describe('Devoir à la maison : l’élève', () => {
  it('entre avec le code et commence tout de suite, sans attendre le professeur', async () => {
    const { body: s } = await donnerDevoir({ echeance: dans(24) }).expect(201);
    const eleve = invite();
    const { body: entree } = await rejoindre(eleve, s.code, 'Amina').expect(201);
    assert.equal(entree.acces, null);
    const { body: depart } = await commencer(eleve).expect(201);
    assert.ok(depart.question);
    await repondre(eleve, depart.partieId, depart.question).expect(200);
  });

  it('ne se ferme pas quand le professeur s’en va', async () => {
    const { body: s } = await donnerDevoir({ echeance: null }).expect(201);
    await requete(`UPDATE session SET hote_vu_le = now() - interval '1 day' WHERE id = $1`, [s.id]);
    const eleve = invite();
    await rejoindre(eleve, s.code, 'Yanis').expect(201);
    await commencer(eleve).expect(201);
    const { body } = await eleve.get(`${API}/sessions/participant`).expect(200);
    assert.equal(body.statut, 'LANCEE');
  });

  it('date limite passée : plus d’entrée, plus de départ, et la partie en cours s’arrête', async () => {
    const { body: s } = await donnerDevoir({ echeance: dans(2) }).expect(201);
    const enRetard = invite();
    await rejoindre(enRetard, s.code, 'Lina').expect(201);           // entrée, mais pas commencé
    const enCours = invite();
    await rejoindre(enCours, s.code, 'Omar').expect(201);
    const { body: depart } = await commencer(enCours).expect(201);

    await depasser(s);
    const refus = await rejoindre(invite(), s.code, 'Trop tard').expect(409);
    assert.equal(refus.body.code, 'DELAI_DEPASSE');
    assert.equal((await commencer(enRetard).expect(409)).body.code, 'DELAI_DEPASSE');
    assert.equal((await repondre(enCours, depart.partieId, depart.question).expect(409)).body.code, 'DELAI_DEPASSE');
    const { body: etat } = await enCours.get(`${API}/parties/${depart.partieId}`).expect(200);
    assert.equal(etat.terminee, true);
    const { body: suivi } = await enRetard.get(`${API}/sessions/participant`).expect(200);
    assert.equal(suivi.session.delaiDepasse, true);
  });
});

describe('Devoir à la maison : prolonger', () => {
  it('pour toute la classe', async () => {
    const { body: s } = await donnerDevoir({ echeance: dans(2) }).expect(201);
    await depasser(s);
    await rejoindre(invite(), s.code, 'Refusé').expect(409);
    const nouvelle = dans(24);
    const { body } = await prof.put(`${API}/createur/sessions/${s.id}/echeance`).send({ echeance: nouvelle }).expect(200);
    assert.equal(new Date(body.echeance).toISOString(), nouvelle);
    await rejoindre(invite(), s.code, 'Accepté').expect(201);
    // Retirer la date limite
    await prof.put(`${API}/createur/sessions/${s.id}/echeance`).send({ echeance: null }).expect(200);
    await prof.put(`${API}/createur/sessions/${s.id}/echeance`).send({}).expect(400);
    await autreProf.put(`${API}/createur/sessions/${s.id}/echeance`).send({ echeance: null }).expect(404);
  });

  it('pour un seul élève : lui continue, les autres non', async () => {
    const { body: s } = await donnerDevoir({ echeance: dans(2) }).expect(201);
    const malade = invite();
    const { body: m } = await rejoindre(malade, s.code, 'Malade').expect(201);
    const autre = invite();
    await rejoindre(autre, s.code, 'Autre').expect(201);
    await depasser(s);

    await prof.put(`${API}/createur/sessions/${s.id}/participants/${m.participantId}/echeance`).send({ echeance: dans(24) }).expect(200);
    const { body: depart } = await commencer(malade).expect(201);
    await repondre(malade, depart.partieId, depart.question).expect(200);
    assert.equal((await commencer(autre).expect(409)).body.code, 'DELAI_DEPASSE');

    const { body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.ok(body.participants.find((p) => p.nom === 'Malade').echeance);
    await prof.put(`${API}/createur/sessions/${s.id}/participants/${UUID_INCONNU}/echeance`).send({ echeance: dans(5) }).expect(404);
  });

  it('une session ordinaire n’a pas de date limite', async () => {
    const { body: s } = await prof.post(`${API}/createur/sessions`).send({ quizId: quiz.id }).expect(201);
    const r = await prof.put(`${API}/createur/sessions/${s.id}/echeance`).send({ echeance: dans(5) }).expect(409);
    assert.equal(r.body.code, 'PAS_UN_DEVOIR');
  });
});
