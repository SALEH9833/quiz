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

describe('Catégories : le créateur demande, l’admin supprime', () => {
  it('un créateur ne supprime pas : il demande, peut annuler ; l’admin voit la demande, refuse ou supprime', async () => {
    const { body: c } = await prof.post(`${API}/createur/categories`).send({ nom: 'Réseaux' }).expect(201);
    await prof.delete(`${API}/admin/categories/${c.id}`).expect(403);

    await prof.post(`${API}/createur/categories/${c.id}/suppression`).expect(204);
    const res = await autreProf.post(`${API}/createur/categories/${c.id}/suppression`).expect(409);
    assert.equal(res.body.code, 'DEJA_DEMANDEE');
    const { body: vuAdmin } = await admin.get(`${API}/createur/categories`).expect(200);
    const demande = vuAdmin.find((x) => x.id === c.id).demandeSuppression;
    assert.match(demande.par, /^createur_/);
    assert.equal(vuAdmin[0].id, c.id);                       // les demandes en premier
    const { body: vuProf } = await prof.get(`${API}/createur/categories`).expect(200);
    assert.equal(vuProf.find((x) => x.id === c.id).demandeSuppression.parMoi, true);

    await autreProf.delete(`${API}/createur/categories/${c.id}/suppression`).expect(404);   // pas la sienne
    await prof.delete(`${API}/createur/categories/${c.id}/suppression`).expect(204);        // annulée
    await prof.post(`${API}/createur/categories/${c.id}/suppression`).expect(204);
    await admin.delete(`${API}/createur/categories/${c.id}/suppression`).expect(204);       // refusée
    assert.equal((await prof.get(`${API}/createur/categories`)).body.find((x) => x.id === c.id).demandeSuppression, null);

    await prof.post(`${API}/createur/categories/${c.id}/suppression`).expect(204);
    await admin.delete(`${API}/admin/categories/${c.id}`).expect(204);                    // acceptée
    await prof.post(`${API}/createur/categories/${UUID_INCONNU}/suppression`).expect(404);
    await prof.post(`${API}/createur/categories/pas-un-id/suppression`).expect(400);
  });

  it('un créateur renomme ses catégories, pas celles des autres', async () => {
    const { body: c } = await prof.post(`${API}/createur/categories`).send({ nom: 'Algèbre' }).expect(201);
    await prof.patch(`${API}/createur/categories/${c.id}`).send({ nom: 'Algèbre linéaire' }).expect(200);
    await autreProf.patch(`${API}/createur/categories/${c.id}`).send({ nom: 'Piraté' }).expect(404);
  });
});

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
