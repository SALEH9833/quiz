import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import {
  API, MOT_DE_PASSE, invite, creerCompte, creerBrouillon, bonnesReponses, viderBase, fermerConnexions, requete,
} from './aide/api.js';

let admin;
let prof;
let autreProf;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
});
after(fermerConnexions);

// Un élève : son compte, et un second navigateur connecté au même compte
async function eleve() {
  const { agent, utilisateur } = await creerCompte('JOUEUR');
  const autreNavigateur = request.agent(app);
  await autreNavigateur.post(`${API}/comptes/connexion`).send({ email: utilisateur.email, motDePasse: MOT_DE_PASSE }).expect(200);
  return { agent, autreNavigateur, utilisateur };
}

// Un examen de 5 questions, avec ses élèves, ouvert par le professeur
async function examenOuvert(eleves) {
  const examen = await creerBrouillon(prof, { mode: 'EXAMEN', titre: 'Contrôle de JavaScript' });
  for (const e of eleves) {
    await prof.post(`${API}/createur/examens/${examen.id}/eleves`).send({ identifiant: e.utilisateur.pseudo }).expect(201);
  }
  await prof.post(`${API}/createur/examens/${examen.id}/ouvrir`).expect(200);
  return examen;
}

async function repondreTout(agent, examen, depart) {
  let { question } = depart;
  let derniere;
  while (question) {
    derniere = await agent.post(`${API}/parties/${depart.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: bonnesReponses(examen, question.id) }).expect(200);
    question = derniere.body.questionSuivante;
  }
  return derniere.body;
}

const statutDe = async (examen, e) => {
  const { body } = await prof.get(`${API}/createur/examens/${examen.id}`).expect(200);
  return body.eleves.find((x) => x.id === e.utilisateur.id);
};

describe('Créer et ouvrir un examen', () => {
  it('un examen ne passe pas par l’admin, ne s’ouvre qu’avec des élèves, n’est jamais public', async () => {
    const examen = await creerBrouillon(prof, { mode: 'EXAMEN' });
    assert.equal(examen.mode, 'EXAMEN');
    await prof.post(`${API}/createur/quiz/${examen.id}/soumettre`).expect(409);
    await prof.post(`${API}/createur/examens/${examen.id}/ouvrir`).expect(409);          // aucun élève

    const e = await eleve();
    await prof.post(`${API}/createur/examens/${examen.id}/eleves`).send({ identifiant: e.utilisateur.email }).expect(201);
    await prof.post(`${API}/createur/examens/${examen.id}/eleves`).send({ identifiant: e.utilisateur.pseudo }).expect(409);
    await prof.post(`${API}/createur/examens/${examen.id}/eleves`).send({ identifiant: 'personne_ici' }).expect(404);
    await prof.post(`${API}/createur/examens/${examen.id}/ouvrir`).expect(200);

    const { body: catalogue } = await invite().get(`${API}/quiz`).expect(200);
    assert.ok(!catalogue.quiz.some((q) => q.id === examen.id));
    await invite().get(`${API}/quiz/${examen.id}`).expect(404);
    await invite().get(`${API}/quiz/${examen.id}/classement`).expect(404);
    await e.agent.post(`${API}/parties`).send({ quizId: examen.id }).expect(404);        // pas comme un quiz public
  });

  it('anti-IDOR : l’examen d’un autre professeur répond 404 ; 403 pour un joueur', async () => {
    const e = await eleve();
    const examen = await examenOuvert([e]);
    await autreProf.get(`${API}/createur/examens/${examen.id}`).expect(404);
    await autreProf.post(`${API}/createur/examens/${examen.id}/eleves`).send({ identifiant: 'x' }).expect(404);
    await e.agent.get(`${API}/createur/examens/${examen.id}`).expect(403);
  });
});

describe('Passer un examen', () => {
  it('seuls les élèves inscrits le voient et le commencent', async () => {
    const [inscrit, intrus] = [await eleve(), await eleve()];
    const examen = await examenOuvert([inscrit]);
    const { body: liste } = await inscrit.agent.get(`${API}/examens`).expect(200);
    assert.equal(liste.find((x) => x.id === examen.id).statut, 'A_PASSER');
    await intrus.agent.get(`${API}/examens/${examen.id}`).expect(404);
    await intrus.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(404);
    await invite().post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(401);
  });

  it('pendant l’examen, rien n’est révélé ; à la fin, le score sans la correction ; une seule tentative', async () => {
    const e = await eleve();
    const examen = await examenOuvert([e]);
    const { body: depart } = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    const { body: r } = await e.agent.post(`${API}/parties/${depart.partieId}/reponses`)
      .send({ questionId: depart.question.id, reponseIds: bonnesReponses(examen, depart.question.id) }).expect(200);
    for (const cle of ['correcte', 'points', 'score', 'bonnesReponses', 'explication']) assert.ok(!(cle in r), cle);

    await repondreTout(e.agent, examen, { partieId: depart.partieId, question: r.questionSuivante });
    const { body: resultat } = await e.agent.get(`${API}/parties/${depart.partieId}/resultat`).expect(200);
    assert.equal(resultat.examen, true);
    assert.deepEqual(resultat.questions, []);
    assert.equal(resultat.jetonPartage, null);
    assert.ok(resultat.score > 0);

    const res = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(409);
    assert.equal(res.body.code, 'DEJA_PASSE');
    assert.equal((await statutDe(examen, e)).statut, 'TERMINE');
  });
});

describe('Surveillance : exclusion et signalement au professeur', () => {
  it('un écart signalé par le navigateur exclut l’élève ; le prof le voit', async () => {
    const e = await eleve();
    const examen = await examenOuvert([e]);
    const { body: depart } = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    const { body } = await e.agent.post(`${API}/parties/${depart.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(200);
    assert.equal(body.exclue, true);

    const res = await e.agent.post(`${API}/parties/${depart.partieId}/reponses`)
      .send({ questionId: depart.question.id, reponseIds: [] }).expect(409);
    assert.equal(res.body.code, 'EXCLU');

    const vu = await statutDe(examen, e);
    assert.equal(vu.statut, 'EXCLU');
    assert.deepEqual(vu.incidents.map((i) => i.type), ['ONGLET_CACHE']);
    const { body: liste } = await prof.get(`${API}/createur/examens`).expect(200);
    assert.equal(liste.find((x) => x.id === examen.id).incidentsNonVus, 1);
    await prof.post(`${API}/createur/examens/${examen.id}/incidents/vus`).expect(204);
    const { body: apres } = await prof.get(`${API}/createur/examens`).expect(200);
    assert.equal(apres.find((x) => x.id === examen.id).incidentsNonVus, 0);
  });

  it('répondre depuis un autre navigateur exclut l’élève (AUTRE_NAVIGATEUR)', async () => {
    const e = await eleve();
    const examen = await examenOuvert([e]);
    const { body: depart } = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    const res = await e.autreNavigateur.post(`${API}/parties/${depart.partieId}/reponses`)
      .send({ questionId: depart.question.id, reponseIds: [] }).expect(409);
    assert.equal(res.body.code, 'EXCLU');
    assert.deepEqual((await statutDe(examen, e)).incidents.map((i) => i.type), ['AUTRE_NAVIGATEUR']);
  });

  it('recommencer pendant une partie en cours (page rechargée) exclut l’élève (PAGE_QUITTEE)', async () => {
    const e = await eleve();
    const examen = await examenOuvert([e]);
    await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    const res = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(409);
    assert.equal(res.body.code, 'EXCLU');
    assert.deepEqual((await statutDe(examen, e)).incidents.map((i) => i.type), ['PAGE_QUITTEE']);
  });

  it('le professeur autorise une nouvelle tentative après une exclusion, pas avant', async () => {
    const e = await eleve();
    const examen = await examenOuvert([e]);
    await prof.post(`${API}/createur/examens/${examen.id}/eleves/${e.utilisateur.id}/tentative`).expect(409);
    const { body: d } = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    await e.agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'PLEIN_ECRAN_QUITTE' }).expect(200);
    await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(409);
    await prof.post(`${API}/createur/examens/${examen.id}/eleves/${e.utilisateur.id}/tentative`).expect(200);
    await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
  });

  it('400 pour un type d’incident inconnu ; 404 pour la partie d’un autre ou un quiz public', async () => {
    const [e, autre] = [await eleve(), await eleve()];
    const examen = await examenOuvert([e]);
    const { body: d } = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    await e.agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'PIRATAGE' }).expect(400);
    await autre.agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(404);
  });
});

describe('Gérer les élèves et fermer', () => {
  it('retirer un élève qui n’a pas commencé ; pas celui qui a commencé', async () => {
    const [a, b] = [await eleve(), await eleve()];
    const examen = await examenOuvert([a, b]);
    await a.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    await prof.delete(`${API}/createur/examens/${examen.id}/eleves/${a.utilisateur.id}`).expect(409);
    await prof.delete(`${API}/createur/examens/${examen.id}/eleves/${b.utilisateur.id}`).expect(204);
  });

  it('fermer arrête les parties en cours ; plus personne ne peut commencer', async () => {
    const [a, b] = [await eleve(), await eleve()];
    const examen = await examenOuvert([a, b]);
    const { body: d } = await a.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    await prof.post(`${API}/createur/examens/${examen.id}/fermer`).expect(200);
    const { rows: [p] } = await requete('SELECT terminee_le FROM partie WHERE id = $1', [d.partieId]);
    assert.ok(p.terminee_le);
    await b.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(409);
    const { body: liste } = await b.agent.get(`${API}/examens`).expect(200);
    assert.equal(liste.find((x) => x.id === examen.id).statut, 'FERME');
  });

  it('les parties d’examen n’entrent ni dans l’historique joueur ni dans le classement général', async () => {
    const e = await eleve();
    const examen = await examenOuvert([e]);
    const { body: d } = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    await repondreTout(e.agent, examen, d);
    const { body: historique } = await e.agent.get(`${API}/comptes/moi/parties`).expect(200);
    assert.ok(!historique.some((p) => p.quizId === examen.id));
    const { body: general } = await invite().get(`${API}/classement`).expect(200);
    assert.ok(!general.some((l) => l.pseudo === e.utilisateur.pseudo));
    void admin;
  });
});

describe('v1.3 : rejoindre un examen avec un code d’invitation', () => {
  it('le professeur crée un code ; l’élève le voit sans être connecté, puis le rejoint connecté et peut passer l’examen', async () => {
    const examen = await creerBrouillon(prof, { mode: 'EXAMEN', titre: 'Contrôle de JavaScript' });
    const { body: inv } = await prof.post(`${API}/createur/examens/${examen.id}/invitation`).send({}).expect(201);
    // Pas encore ouvert : on peut déjà s'inscrire avec le code
    const tot = await eleve();
    assert.equal((await tot.agent.post(`${API}/invitations/${inv.code}`).expect(200)).body.ouvert, false);
    await prof.post(`${API}/createur/examens/${examen.id}/ouvrir`).expect(200);
    assert.match(inv.code, /^[A-Z2-9]{8}$/);
    assert.equal(inv.expireLe, null);
    await autreProf.post(`${API}/createur/examens/${examen.id}/invitation`).send({}).expect(404);

    const { body: infos } = await invite().get(`${API}/invitations/${inv.code.toLowerCase()}`).expect(200);
    assert.deepEqual([infos.titre, infos.ouvert, infos.nombreQuestions], ['Contrôle de JavaScript', true, 5]);
    await invite().post(`${API}/invitations/${inv.code}`).expect(401);

    const e = await eleve();
    const { body: r } = await e.agent.post(`${API}/invitations/${inv.code}`).expect(200);
    assert.deepEqual([r.examenId, r.dejaInscrit], [examen.id, false]);
    assert.equal((await e.agent.post(`${API}/invitations/${inv.code}`).expect(200)).body.dejaInscrit, true);
    const { body: d } = await e.agent.post(`${API}/parties/examen`).send({ quizId: examen.id }).expect(201);
    assert.ok(d.question);
    const { body: vue } = await prof.get(`${API}/createur/examens/${examen.id}`).expect(200);
    assert.equal(vue.eleves.length, 2);
    assert.equal(vue.examen.codeInvitation, inv.code);
  });

  it('date d’expiration, désactivation, nouveau code ; code inconnu : 404', async () => {
    const examen = await creerBrouillon(prof, { mode: 'EXAMEN' });
    await prof.post(`${API}/createur/examens/${examen.id}/invitation`).send({ expireLe: '2020-01-01' }).expect(400);
    await prof.post(`${API}/createur/examens/${examen.id}/invitation`).send({ expireLe: '01/01/2099' }).expect(400);
    const { body: a } = await prof.post(`${API}/createur/examens/${examen.id}/invitation`).send({ expireLe: '2099-12-31' }).expect(201);
    assert.ok(a.expireLe.startsWith('2099-12-31'));
    const { body: b } = await prof.post(`${API}/createur/examens/${examen.id}/invitation`).send({}).expect(201);
    assert.notEqual(a.code, b.code);
    await invite().get(`${API}/invitations/${a.code}`).expect(404);                // l'ancien ne marche plus
    await requete(`UPDATE quiz SET code_expire_le = now() - interval '1 minute' WHERE id = $1`, [examen.id]);
    await invite().get(`${API}/invitations/${b.code}`).expect(404);                // expiré
    const { body: c } = await prof.post(`${API}/createur/examens/${examen.id}/invitation`).send({}).expect(201);
    await prof.delete(`${API}/createur/examens/${examen.id}/invitation`).expect(204);
    await invite().get(`${API}/invitations/${c.code}`).expect(404);
    await invite().get(`${API}/invitations/pas-un-code`).expect(404);
  });
});

describe('v1.3 : e-mail quand le professeur inscrit un élève', () => {
  it('l’élève reçoit un e-mail avec le titre de l’examen et le lien « Mes examens »', async () => {
    const { boiteDeTest } = await import('../src/courriel.js');
    const e = await eleve();
    const examen = await creerBrouillon(prof, { mode: 'EXAMEN', titre: 'Contrôle UML' });
    const avant = boiteDeTest.length;
    await prof.post(`${API}/createur/examens/${examen.id}/eleves`).send({ identifiant: e.utilisateur.email }).expect(201);
    await new Promise((ok) => { setTimeout(ok, 20) });
    const mail = boiteDeTest.slice(avant).find((m) => m.a === e.utilisateur.email);
    assert.ok(mail);
    assert.match(mail.sujet, /Contrôle UML/);
    assert.match(mail.texte, /\/profil\/examens/);
  });
});
