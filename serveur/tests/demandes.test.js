import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, MOT_DE_PASSE, UUID_INCONNU, invite, creerCompte, creerBrouillon, viderBase, fermerConnexions, requete,
} from './aide/api.js';
import { boiteDeTest } from '../src/courriel.js';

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

describe('Historique des sessions', () => {
  it('on efface une session terminée (pas une ouverte), ou tout l’historique', async () => {
    const quiz = await creerBrouillon(prof, { titre: 'Historique' });
    const { body: s1 } = await prof.post(`${API}/createur/sessions`).send({ quizId: quiz.id }).expect(201);
    const { body: s2 } = await prof.post(`${API}/createur/sessions`).send({ quizId: quiz.id }).expect(201);
    const { body: s3 } = await prof.post(`${API}/createur/sessions`).send({ quizId: quiz.id }).expect(201);
    const res = await prof.delete(`${API}/createur/sessions/${s1.id}`).expect(409);
    assert.equal(res.body.code, 'OUVERTE');
    await prof.post(`${API}/createur/sessions/${s1.id}/fermer`).expect(204);
    await autreProf.delete(`${API}/createur/sessions/${s1.id}`).expect(404);
    await prof.delete(`${API}/createur/sessions/${s1.id}`).expect(204);
    await prof.get(`${API}/createur/sessions/${s1.id}`).expect(404);

    await prof.post(`${API}/createur/sessions/${s2.id}/fermer`).expect(204);
    const { body } = await prof.delete(`${API}/createur/sessions`).expect(200);
    assert.equal(body.supprimees, 1);                                  // s3 est encore ouverte
    const { body: liste } = await prof.get(`${API}/createur/sessions`).expect(200);
    assert.deepEqual(liste.map((x) => x.id), [s3.id]);
  });
});

describe('Mot de passe oublié', () => {
  const lienDe = (email) => boiteDeTest.findLast((m) => m.a === email)?.texte.match(/\/reinitialiser\/([A-Za-z0-9_-]{43})/)?.[1];

  it('lien par e-mail, usage unique, anciennes sessions déconnectées', async () => {
    const { agent, utilisateur } = await creerCompte();
    await invite().post(`${API}/comptes/mot-de-passe-oublie`).send({ email: utilisateur.email.toUpperCase() }).expect(204);
    const jeton = lienDe(utilisateur.email);
    assert.ok(jeton);

    await invite().post(`${API}/comptes/reinitialiser`).send({ jeton, nouveauMotDePasse: 'court' }).expect(400);
    await new Promise((r) => setTimeout(r, 1100));                  // la session de l'agent date d'avant
    await invite().post(`${API}/comptes/reinitialiser`).send({ jeton, nouveauMotDePasse: 'nouveau-mot-de-passe' }).expect(204);
    const encore = await invite().post(`${API}/comptes/reinitialiser`).send({ jeton, nouveauMotDePasse: 'encore-un-autre' }).expect(400);
    assert.equal(encore.body.code, 'LIEN_INVALIDE');

    assert.equal((await agent.get(`${API}/comptes/moi`)).body, null);  // ancienne session : invalide
    await invite().post(`${API}/comptes/connexion`).send({ email: utilisateur.email, motDePasse: MOT_DE_PASSE }).expect(401);
    const nouvel = invite();
    await nouvel.post(`${API}/comptes/connexion`).send({ email: utilisateur.email, motDePasse: 'nouveau-mot-de-passe' }).expect(200);
    assert.equal((await nouvel.get(`${API}/comptes/moi`)).body.id, utilisateur.id);
  });

  it('même réponse pour un e-mail inconnu ; lien expiré ou inventé refusé', async () => {
    const avant = boiteDeTest.length;
    await invite().post(`${API}/comptes/mot-de-passe-oublie`).send({ email: 'personne@exemple.com' }).expect(204);
    assert.equal(boiteDeTest.length, avant);
    await invite().post(`${API}/comptes/mot-de-passe-oublie`).send({ email: 'pas un email' }).expect(400);
    await invite().post(`${API}/comptes/reinitialiser`).send({ jeton: 'x'.repeat(43), nouveauMotDePasse: 'nouveau-mot-de-passe' }).expect(400);

    const { utilisateur } = await creerCompte();
    await invite().post(`${API}/comptes/mot-de-passe-oublie`).send({ email: utilisateur.email }).expect(204);
    const jeton = lienDe(utilisateur.email);
    await requete("UPDATE reinitialisation SET expire_le = now() - interval '1 minute'");
    await invite().post(`${API}/comptes/reinitialiser`).send({ jeton, nouveauMotDePasse: 'nouveau-mot-de-passe' }).expect(400);
  });

  it('l’admin crée un lien valable 24 h ; un non-admin ne peut pas', async () => {
    const { utilisateur } = await creerCompte();
    await prof.post(`${API}/admin/utilisateurs/${utilisateur.id}/reinitialisation`).expect(403);
    const { body } = await admin.post(`${API}/admin/utilisateurs/${utilisateur.id}/reinitialisation`).expect(201);
    assert.match(body.lien, /^http:\/\/localhost:5173\/reinitialiser\/[A-Za-z0-9_-]{43}$/);
    assert.ok(new Date(body.expireLe) - Date.now() > 23 * 3600 * 1000);
    await admin.post(`${API}/admin/utilisateurs/${UUID_INCONNU}/reinitialisation`).expect(404);
    const jeton = body.lien.split('/').pop();
    await invite().post(`${API}/comptes/reinitialiser`).send({ jeton, nouveauMotDePasse: 'choisi-par-moi' }).expect(204);
  });
});
