import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, viderBase, fermerConnexions } from './aide/api.js';
import { boiteDeTest } from '../src/courriel.js';

let admin;
let adminInfos;
let prof;
let profInfos;
let autreProf;
let autreProfInfos;
let eleve;
let eleveInfos;
let autreEleve;
let autreEleveInfos;
let classe;

before(async () => {
  await viderBase();
  ({ agent: admin, utilisateur: adminInfos } = await creerCompte('ADMIN'));
  ({ agent: prof, utilisateur: profInfos } = await creerCompte('CREATEUR'));
  ({ agent: autreProf, utilisateur: autreProfInfos } = await creerCompte('CREATEUR'));
  ({ agent: eleve, utilisateur: eleveInfos } = await creerCompte('JOUEUR'));
  ({ agent: autreEleve, utilisateur: autreEleveInfos } = await creerCompte('JOUEUR'));
  ({ body: classe } = await prof.post(`${API}/createur/classes`).send({ nom: 'ISIR 2026' }).expect(201));
  await eleve.post(`${API}/classes/invitation/${classe.codeInvitation}`).expect(200);
  await autreEleve.post(`${API}/classes/invitation/${classe.codeInvitation}`).expect(200);
});
after(fermerConnexions);

describe('Messages', () => {
  it('chacun a ses contacts : l’élève ses professeurs, le professeur ses élèves et l’administration', async () => {
    const { body: duEleve } = await eleve.get(`${API}/messages/contacts`).expect(200);
    assert.deepEqual(duEleve.map((c) => c.id), [profInfos.id]);
    const { body: duProf } = await prof.get(`${API}/messages/contacts`).expect(200);
    assert.deepEqual(new Set(duProf.map((c) => c.id)), new Set([eleveInfos.id, autreEleveInfos.id, adminInfos.id]));
    const { body: deLAdmin } = await admin.get(`${API}/messages/contacts`).expect(200);
    assert.ok(deLAdmin.some((c) => c.id === profInfos.id) && !deLAdmin.some((c) => c.id === eleveInfos.id));
  });

  it('l’élève écrit à son professeur, qui répond ; non lus, puis lus', async () => {
    const avant = boiteDeTest.length;
    await eleve.post(`${API}/messages/${profInfos.id}`).send({ texte: 'Bonjour, je n’ai pas compris la question 3.' }).expect(201);
    await eleve.post(`${API}/messages/${profInfos.id}`).send({ texte: 'Merci !' }).expect(201);
    assert.equal(boiteDeTest.length, avant + 1);              // un seul e-mail pour deux messages non lus
    const { body: compte } = await prof.get(`${API}/messages/compteurs`).expect(200);
    assert.equal(compte.messages, 2);
    const { body: liste } = await prof.get(`${API}/messages`).expect(200);
    assert.equal(liste[0].id, eleveInfos.id);
    assert.equal(liste[0].nonLus, 2);
    const { body: fil } = await prof.get(`${API}/messages/${eleveInfos.id}`).expect(200);
    assert.equal(fil.messages.length, 2);
    assert.equal(fil.peutRepondre, true);
    const { body: apres } = await prof.get(`${API}/messages/compteurs`).expect(200);
    assert.equal(apres.messages, 0);
    await prof.post(`${API}/messages/${eleveInfos.id}`).send({ texte: 'Je vous explique demain en classe.' }).expect(201);
    const { body: filEleve } = await eleve.get(`${API}/messages/${profInfos.id}`).expect(200);
    assert.equal(filEleve.messages.length, 3);
    assert.equal(filEleve.messages.at(-1).deMoi, false);
  });

  it('pas de message entre élèves, ni à un professeur qui n’est pas le sien', async () => {
    await eleve.post(`${API}/messages/${autreEleveInfos.id}`).send({ texte: 'Salut' }).expect(404);
    await eleve.post(`${API}/messages/${autreProfInfos.id}`).send({ texte: 'Bonjour' }).expect(404);
    await eleve.get(`${API}/messages/${autreProfInfos.id}`).expect(404);
    await eleve.post(`${API}/messages/${eleveInfos.id}`).send({ texte: 'Moi' }).expect(404);
    await invite().get(`${API}/messages`).expect(401);
  });

  it('le professeur écrit à l’administration ; l’administrateur peut lui répondre', async () => {
    await autreProf.post(`${API}/messages/${adminInfos.id}`).send({ texte: 'Une catégorie Réseaux, possible ?' }).expect(201);
    const { body: conv } = await admin.get(`${API}/messages`).expect(200);
    assert.ok(conv.some((c) => c.id === autreProfInfos.id && c.nonLus === 1));
    await admin.post(`${API}/messages/${autreProfInfos.id}`).send({ texte: 'Oui, c’est fait.' }).expect(201);
  });

  it('400 : message vide ou trop long', async () => {
    await eleve.post(`${API}/messages/${profInfos.id}`).send({ texte: '   ' }).expect(400);
    await eleve.post(`${API}/messages/${profInfos.id}`).send({ texte: 'x'.repeat(2001) }).expect(400);
  });
});

describe('Avis à une classe', () => {
  it('le professeur publie un avis (avec e-mail), les élèves le voient une fois comme nouveau', async () => {
    const avant = boiteDeTest.length;
    const { body: avis } = await prof.post(`${API}/createur/classes/${classe.id}/avis`)
      .send({ titre: 'Test blanc vendredi', texte: 'Révisez les chapitres 1 à 3.', courriel: true }).expect(201);
    assert.equal(avis.courriels, 2);
    assert.equal(boiteDeTest.length, avant + 2);
    const { body: compte } = await eleve.get(`${API}/messages/compteurs`).expect(200);
    assert.equal(compte.avis, 1);
    const { body: liste } = await eleve.get(`${API}/mes-avis`).expect(200);
    assert.equal(liste[0].titre, 'Test blanc vendredi');
    assert.equal(liste[0].nouveau, true);
    const { body: apres } = await eleve.get(`${API}/messages/compteurs`).expect(200);
    assert.equal(apres.avis, 0);
    const { body: classeAvis } = await prof.get(`${API}/createur/classes/${classe.id}/avis`).expect(200);
    assert.equal(classeAvis.length, 1);
    await prof.delete(`${API}/createur/classes/${classe.id}/avis/${avis.id}`).expect(204);
  });

  it('seulement dans ses classes ; titre et texte obligatoires', async () => {
    await autreProf.post(`${API}/createur/classes/${classe.id}/avis`).send({ titre: 'Intrus', texte: 'Non' }).expect(404);
    await prof.post(`${API}/createur/classes/${classe.id}/avis`).send({ titre: '', texte: 'Sans titre' }).expect(400);
    await eleve.post(`${API}/createur/classes/${classe.id}/avis`).send({ titre: 'Moi', texte: 'Élève' }).expect(403);
  });
});
