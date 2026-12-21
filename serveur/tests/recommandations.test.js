import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, UUID_INCONNU, invite, creerCompte, creerQuizPublie, creerBrouillon, viderBase, fermerConnexions, requete } from './aide/api.js';

let admin;
let prof;
let profInfo;
let autreProf;
let autreInfo;
let joueur;
let joueurInfo;
let quiz;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof, utilisateur: profInfo } = await creerCompte('CREATEUR'));
  ({ agent: autreProf, utilisateur: autreInfo } = await creerCompte('CREATEUR'));
  ({ agent: joueur, utilisateur: joueurInfo } = await creerCompte('JOUEUR'));
  quiz = await creerQuizPublie(prof, admin);
  await creerQuizPublie(autreProf, admin);
});
after(fermerConnexions);

describe('Recommandations écrites', () => {
  it('une par compte et par professeur, modifiable ; le prof masque ; l’admin supprime', async () => {
    await invite().put(`${API}/profs/${profInfo.pseudo}/recommandation`).send({ texte: 'Très bon professeur' }).expect(401);
    await joueur.put(`${API}/profs/${profInfo.pseudo}/recommandation`).send({ texte: 'court' }).expect(400);
    await prof.put(`${API}/profs/${profInfo.pseudo}/recommandation`).send({ texte: 'Je suis le meilleur' }).expect(409);
    await joueur.put(`${API}/profs/${profInfo.pseudo}/recommandation`).send({ texte: 'Explique très clairement.' }).expect(200);
    await joueur.put(`${API}/profs/${profInfo.pseudo}/recommandation`).send({ texte: 'Explique très clairement, merci !' }).expect(200);
    let { body } = await joueur.get(`${API}/profs/${profInfo.pseudo}`).expect(200);
    assert.equal(body.recommandations.length, 1);
    assert.equal(body.maRecommandation, 'Explique très clairement, merci !');
    assert.equal(body.recommandations[0].mienne, true);
    const reco = body.recommandations[0];
    await autreProf.patch(`${API}/createur/recommandations/${reco.id}`).send({ masque: true }).expect(404);
    await prof.patch(`${API}/createur/recommandations/${reco.id}`).send({ masque: true }).expect(200);
    ({ body } = await invite().get(`${API}/profs/${profInfo.pseudo}`).expect(200));
    assert.equal(body.recommandations.length, 0);
    ({ body } = await prof.get(`${API}/profs/${profInfo.pseudo}`).expect(200));
    assert.equal(body.recommandations[0].masque, true);
    await prof.patch(`${API}/createur/recommandations/${reco.id}`).send({ masque: false }).expect(200);
    const { body: liste } = await invite().get(`${API}/profs`).expect(200);
    assert.equal(liste.profs[0].pseudo, profInfo.pseudo);
    assert.equal(liste.profs[0].recommandations, 1);
    await joueur.delete(`${API}/admin/recommandations/${reco.id}`).expect(403);
    await admin.delete(`${API}/admin/recommandations/${UUID_INCONNU}`).expect(404);
    await admin.delete(`${API}/admin/recommandations/${reco.id}`).expect(204);
    await joueur.put(`${API}/profs/${profInfo.pseudo}/recommandation`).send({ texte: 'Je le recommande encore.' }).expect(200);
    await joueur.delete(`${API}/profs/${profInfo.pseudo}/recommandation`).expect(204);
  });

  it('professeurs recommandés : d’abord celui qui enseigne ce que je joue, jamais un prof déjà suivi', async () => {
    await requete(`UPDATE categorie SET nom = 'Catégorie rare' WHERE id = (SELECT categorie_id FROM quiz WHERE id = $1)`, [quiz.id]).catch(() => {});
    await requete(`INSERT INTO partie (quiz_id, joueur_id, jeton_partage, terminee_le) VALUES ($1, $2, 'jeton-reco-test', now())`, [quiz.id, joueurInfo.id]);
    let { body } = await joueur.get(`${API}/profs/recommandes`).expect(200);
    assert.ok(body.length >= 2);
    assert.equal(body.find((p) => p.pseudo === profInfo.pseudo).raison, 'Enseigne ce que vous jouez');
    await joueur.post(`${API}/profs/${profInfo.pseudo}/abonnement`).send({}).expect(201);
    ({ body } = await joueur.get(`${API}/profs/recommandes`).expect(200));
    assert.equal(body.some((p) => p.pseudo === profInfo.pseudo), false);
    ({ body } = await invite().get(`${API}/profs/recommandes`).expect(200));
    assert.ok(body.length >= 2);
    assert.equal(autreInfo.role, 'CREATEUR');
  });
});

describe('Visibilité des quiz', () => {
  it('un quiz publié devient privé (hors du catalogue et de la page du prof) puis redevient public', async () => {
    const brouillon = await creerBrouillon(prof);
    await prof.put(`${API}/createur/quiz/${brouillon.id}/visibilite`).send({ prive: true }).expect(409);
    await autreProf.put(`${API}/createur/quiz/${quiz.id}/visibilite`).send({ prive: true }).expect(404);
    await prof.put(`${API}/createur/quiz/${quiz.id}/visibilite`).send({ prive: 'oui' }).expect(400);
    const { body } = await prof.put(`${API}/createur/quiz/${quiz.id}/visibilite`).send({ prive: true }).expect(200);
    assert.deepEqual([body.prive, body.mode], [true, 'PRIVE']);
    await invite().get(`${API}/quiz/${quiz.id}`).expect(404);
    const { body: page } = await invite().get(`${API}/profs/${profInfo.pseudo}`).expect(200);
    assert.equal(page.quiz.some((q) => q.id === quiz.id), false);
    // Toujours utilisable en classe : une session se lance sur un quiz privé
    await prof.post(`${API}/createur/sessions`).send({ quizId: quiz.id }).expect(201);
    await prof.put(`${API}/createur/quiz/${quiz.id}/visibilite`).send({ prive: false }).expect(200);
    await invite().get(`${API}/quiz/${quiz.id}`).expect(200);
  });

  it('un examen fermé devient public : une copie soumise à validation, une seule fois', async () => {
    const examen = await creerBrouillon(prof, { mode: 'EXAMEN' });
    await prof.post(`${API}/createur/examens/${examen.id}/eleves`).send({ identifiant: joueurInfo.pseudo }).expect(201);
    await prof.post(`${API}/createur/examens/${examen.id}/rendre-public`).expect(409);
    await prof.post(`${API}/createur/examens/${examen.id}/ouvrir`).expect(200);
    await prof.post(`${API}/createur/examens/${examen.id}/fermer`).expect(200);
    await prof.put(`${API}/createur/quiz/${examen.id}/visibilite`).send({ prive: false }).expect(409);
    await autreProf.post(`${API}/createur/examens/${examen.id}/rendre-public`).expect(404);
    const { body } = await prof.post(`${API}/createur/examens/${examen.id}/rendre-public`).expect(201);
    assert.equal(body.statut, 'SOUMIS');
    await prof.post(`${API}/createur/examens/${examen.id}/rendre-public`).expect(409);
    const { body: copie } = await prof.get(`${API}/createur/quiz/${body.quizId}`).expect(200);
    assert.equal(copie.mode, 'PUBLIC');
    assert.equal(copie.questions.length, examen.questions.length);
    assert.deepEqual(copie.questions.map((q) => q.reponses.length), examen.questions.map((q) => q.reponses.length));
    await admin.patch(`${API}/admin/quiz/${body.quizId}`).send({ decision: 'valider' }).expect(200);
    await invite().get(`${API}/quiz/${body.quizId}`).expect(200);
    const { rows: [ex] } = await requete('SELECT statut, mode FROM quiz WHERE id = $1', [examen.id]);
    assert.deepEqual([ex.statut, ex.mode], ['ARCHIVE', 'EXAMEN']);
  });
});
