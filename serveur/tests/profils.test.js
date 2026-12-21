import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions, requete } from './aide/api.js';
import { boiteDeTest } from '../src/courriel.js';

let admin;
let prof;
let profInfo;
let joueur;
let joueurInfo;
let autre;

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof, utilisateur: profInfo } = await creerCompte('CREATEUR'));
  ({ agent: joueur, utilisateur: joueurInfo } = await creerCompte('JOUEUR'));
  ({ agent: autre } = await creerCompte('JOUEUR'));
});
after(fermerConnexions);

describe('Profil public du professeur', () => {
  it('le professeur remplit son profil ; tout le monde le voit, avec ses quiz publics seulement', async () => {
    const { body } = await prof.put(`${API}/createur/profil`).send({
      bio: 'Professeur de réseaux.', matiere: 'Réseaux', etablissement: 'EST Safi',
      contactCourriel: 'Prof@Exemple.com', contactWhatsapp: '+212 600 000 000', contactLien: 'https://exemple.com/prof',
    }).expect(200);
    assert.deepEqual([body.contactCourriel, body.contactWhatsapp, body.profilPublic], ['prof@exemple.com', '+212600000000', true]);
    await creerQuizPublie(prof, admin);
    await creerBrouillon(prof);
    const { body: page } = await invite().get(`${API}/profs/${profInfo.pseudo.toUpperCase()}`).expect(200);
    assert.equal(page.matiere, 'Réseaux');
    assert.equal(page.quiz.length, 1);
    assert.equal(page.contact.whatsapp, '+212600000000');
    assert.equal(page.id, undefined);
    assert.equal(page.email, undefined);
    assert.deepEqual([page.abonne, page.moi], [false, false]);
    const { body: liste } = await invite().get(`${API}/profs?matiere=seau`).expect(200);
    assert.deepEqual(liste.profs.map((p) => p.pseudo), [profInfo.pseudo]);
    const { body: matieres } = await invite().get(`${API}/profs/matieres`).expect(200);
    assert.equal(matieres[0].matiere, 'Réseaux');
  });

  it('400 : champs invalides ; un joueur n’a pas de page de professeur ; profil masqué : 404', async () => {
    await prof.put(`${API}/createur/profil`).send({ contactCourriel: 'pas-une-adresse' }).expect(400);
    await prof.put(`${API}/createur/profil`).send({ contactWhatsapp: '12' }).expect(400);
    await prof.put(`${API}/createur/profil`).send({ contactLien: 'http://exemple.com' }).expect(400);
    await prof.put(`${API}/createur/profil`).send({ bio: 'x'.repeat(501) }).expect(400);
    await joueur.put(`${API}/createur/profil`).send({}).expect(403);
    await invite().get(`${API}/profs/${joueurInfo.pseudo}`).expect(404);
    await invite().get(`${API}/profs/inconnu_du_site`).expect(404);
    await prof.put(`${API}/createur/profil`).send({ matiere: 'Réseaux', profilPublic: false }).expect(200);
    await invite().get(`${API}/profs/${profInfo.pseudo}`).expect(404);
    await prof.put(`${API}/createur/profil`).send({ matiere: 'Réseaux', profilPublic: true }).expect(200);
  });
});

describe('Abonnements', () => {
  it('s’abonner, le fil, ne plus recevoir d’e-mails, se désabonner', async () => {
    await invite().post(`${API}/profs/${profInfo.pseudo}/abonnement`).expect(401);
    let { body } = await joueur.post(`${API}/profs/${profInfo.pseudo}/abonnement`).send({}).expect(201);
    assert.deepEqual([body.abonne, body.courriels, body.abonnes], [true, true, 1]);
    ({ body } = await autre.post(`${API}/profs/${profInfo.pseudo}/abonnement`).send({ courriels: false }).expect(201));
    assert.equal(body.abonnes, 2);
    await prof.post(`${API}/profs/${profInfo.pseudo}/abonnement`).expect(409);
    const { body: page } = await joueur.get(`${API}/profs/${profInfo.pseudo}`).expect(200);
    assert.deepEqual([page.abonne, page.abonnes], [true, 2]);
    const { body: mes } = await joueur.get(`${API}/mes-abonnements`).expect(200);
    assert.deepEqual([mes.profs.length, mes.fil.length, mes.fil[0].createur], [1, 1, profInfo.pseudo]);
    await joueur.patch(`${API}/mes-abonnements/${profInfo.pseudo}`).send({ courriels: false }).expect(200);
    await joueur.patch(`${API}/mes-abonnements/${profInfo.pseudo}`).send({ courriels: 'non' }).expect(400);
    await joueur.patch(`${API}/mes-abonnements/${joueurInfo.pseudo}`).send({ courriels: true }).expect(404);
    await joueur.patch(`${API}/mes-abonnements/${profInfo.pseudo}`).send({ courriels: true }).expect(200);
    ({ body } = await autre.delete(`${API}/profs/${profInfo.pseudo}/abonnement`).expect(200));
    assert.deepEqual([body.abonne, body.abonnes], [false, 1]);
  });

  it('un nouveau quiz publié : un e-mail aux abonnés qui le veulent, pas aux autres', async () => {
    await autre.post(`${API}/profs/${profInfo.pseudo}/abonnement`).send({ courriels: false }).expect(201);
    boiteDeTest.length = 0;
    const quiz = await creerQuizPublie(prof, admin, { titre: 'Les ports réseau' });
    for (let i = 0; i < 40 && boiteDeTest.length === 0; i++) await attendre(25);
    const recus = boiteDeTest.filter((m) => m.sujet.includes('Les ports réseau'));
    assert.equal(recus.length, 1);
    assert.equal(recus[0].a, joueurInfo.email);
    assert.ok(recus[0].texte.includes(`/quiz/${quiz.id}`));
    const { rows } = await requete('SELECT count(*)::int AS n FROM abonnement');
    assert.equal(rows[0].n, 2);
  });
});
