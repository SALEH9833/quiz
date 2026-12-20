import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, invite, creerCompte, creerBrouillon, bonnesReponses, viderBase, fermerConnexions, requete,
} from './aide/api.js';

let prof;
let autreProf;
let amina;
let aminaInfos;
let yanis;
let yanisInfos;
let horsClasse;
let quiz;
let classe;

const dans = (heures) => new Date(Date.now() + heures * 3600_000).toISOString();

before(async () => {
  await viderBase();
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  ({ agent: amina, utilisateur: aminaInfos } = await creerCompte('JOUEUR'));
  ({ agent: yanis, utilisateur: yanisInfos } = await creerCompte('JOUEUR'));
  ({ agent: horsClasse } = await creerCompte('JOUEUR'));
  quiz = await creerBrouillon(prof, { titre: 'Devoir de classe' });
  ({ body: classe } = await prof.post(`${API}/createur/classes`).send({ nom: 'ISIR 2026' }).expect(201));
  await amina.post(`${API}/classes/invitation/${classe.codeInvitation}`).expect(200);
  await yanis.post(`${API}/classes/invitation/${classe.codeInvitation}`).expect(200);
});
after(fermerConnexions);

const donnerALaClasse = (corps = {}) => prof.post(`${API}/createur/sessions`)
  .send({ quizId: quiz.id, devoir: true, echeance: dans(24), classeId: classe.id, ...corps });

// L'élève fait tout le devoir en répondant juste
async function faireLeDevoir(agent, devoirId) {
  await agent.post(`${API}/mes-devoirs/${devoirId}/ouvrir`).expect(200);
  const { body: depart } = await agent.post(`${API}/sessions/participant/commencer`).expect(201);
  let question = depart.question;
  while (question) {
    const { body } = await agent.post(`${API}/parties/${depart.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: bonnesReponses(quiz, question.id) }).expect(200);
    question = body.questionSuivante;
  }
}

describe('Devoir donné à une classe', () => {
  it('chaque élève de la classe a sa ligne dès le départ', async () => {
    const { body: s } = await donnerALaClasse().expect(201);
    const { body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(body.session.classe, 'ISIR 2026');
    assert.equal(body.participants.length, 2);
    assert.ok(body.participants.every((p) => p.statut === 'ATTENTE' && p.eleveId));
  });

  it('seulement une de mes classes, et seulement pour un devoir', async () => {
    await autreProf.post(`${API}/createur/sessions`).send({ quizId: (await creerBrouillon(autreProf)).id, devoir: true, echeance: null, classeId: classe.id }).expect(404);
    await prof.post(`${API}/createur/sessions`).send({ quizId: quiz.id, classeId: classe.id }).expect(400);
  });

  it('on n’y entre pas avec le code sans compte', async () => {
    const { body: s } = await donnerALaClasse().expect(201);
    const r = await invite().post(`${API}/sessions/${s.code}/participants`).send({ participant: 'Intrus' }).expect(403);
    assert.equal(r.body.code, 'DEVOIR_DE_CLASSE');
  });

  it('l’élève le voit dans « Mes devoirs », le fait, et sa note arrive', async () => {
    const { body: s } = await donnerALaClasse().expect(201);
    const { body: avant } = await amina.get(`${API}/mes-devoirs`).expect(200);
    const d = avant.find((x) => x.id === s.id);
    assert.equal(d.statut, 'A_FAIRE');
    assert.equal(d.classe, 'ISIR 2026');
    await faireLeDevoir(amina, s.id);
    const { body: apres } = await amina.get(`${API}/mes-devoirs`).expect(200);
    const rendu = apres.find((x) => x.id === s.id);
    assert.equal(rendu.statut, 'RENDU');
    assert.equal(rendu.pointsObtenus, rendu.pointsTotal);
    // Toujours une seule ligne pour Amina dans le suivi du professeur
    const { body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(body.participants.length, 2);
    assert.equal(body.participants.find((p) => p.eleveId === aminaInfos.id).statut, 'TERMINE');
  });

  it('un élève hors de la classe ne peut pas l’ouvrir', async () => {
    const { body: s } = await donnerALaClasse().expect(201);
    await horsClasse.post(`${API}/mes-devoirs/${s.id}/ouvrir`).expect(404);
    await invite().post(`${API}/mes-devoirs/${s.id}/ouvrir`).expect(401);
  });

  it('prolonger pour un élève qui n’a pas encore commencé', async () => {
    const { body: s } = await donnerALaClasse({ echeance: dans(2) }).expect(201);
    await requete(`UPDATE session SET echeance = now() - interval '1 minute' WHERE id = $1`, [s.id]);
    const { body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    const ligneYanis = body.participants.find((p) => p.eleveId === yanisInfos.id);
    await prof.put(`${API}/createur/sessions/${s.id}/participants/${ligneYanis.id}/echeance`).send({ echeance: dans(24) }).expect(200);
    await faireLeDevoir(yanis, s.id);
    await amina.post(`${API}/mes-devoirs/${s.id}/ouvrir`).expect(200);
    assert.equal((await amina.post(`${API}/sessions/participant/commencer`).expect(409)).body.code, 'DELAI_DEPASSE');
  });

  it('le tableau de notes de la classe : une ligne par élève, une colonne par devoir', async () => {
    const { body } = await prof.get(`${API}/createur/classes/${classe.id}/notes`).expect(200);
    assert.ok(body.devoirs.length >= 4);
    assert.equal(body.eleves.length, 2);
    const ligne = body.eleves.find((e) => e.id === aminaInfos.id);
    assert.equal(ligne.notes.length, body.devoirs.length);
    assert.ok(ligne.notes.some((n) => n?.rendu));
    await autreProf.get(`${API}/createur/classes/${classe.id}/notes`).expect(404);
  });
});

describe('Examen donné à une classe', () => {
  it('inscrit tous les élèves de la classe d’un coup', async () => {
    const examen = await creerBrouillon(prof, { mode: 'EXAMEN' });
    const { body } = await prof.post(`${API}/createur/examens/${examen.id}/classe`).send({ classeId: classe.id }).expect(200);
    assert.equal(body.inscrits, 2);
    const { body: encore } = await prof.post(`${API}/createur/examens/${examen.id}/classe`).send({ classeId: classe.id }).expect(200);
    assert.equal(encore.inscrits, 0);
    await autreProf.post(`${API}/createur/examens/${examen.id}/classe`).send({ classeId: classe.id }).expect(404);
  });
});
