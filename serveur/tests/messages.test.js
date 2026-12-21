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
  it('chacun a ses contacts : l’élève ses professeurs et sa classe, le professeur ses élèves et l’administration', async () => {
    const { body: duEleve } = await eleve.get(`${API}/messages/contacts`).expect(200);
    assert.deepEqual(new Set(duEleve.map((c) => c.id)), new Set([profInfos.id, autreEleveInfos.id]));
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

  it('entre élèves et à tout le monde (recherche) ; « ma classe seulement » ; jamais à soi-même', async () => {
    await eleve.post(`${API}/messages/${autreEleveInfos.id}`).send({ texte: 'Salut, tu as fini le devoir ?' }).expect(201);
    await eleve.post(`${API}/messages/${eleveInfos.id}`).send({ texte: 'Moi' }).expect(404);
    const { body: trouves } = await eleve.get(`${API}/messages/recherche?q=${autreProfInfos.pseudo.slice(0, 4)}`).expect(200);
    assert.ok(trouves.some((u) => u.id === autreProfInfos.id));
    assert.ok(trouves.every((u) => u.email === undefined));
    const { body: rien } = await eleve.get(`${API}/messages/recherche?q=a`).expect(200);
    assert.deepEqual(rien, []);
    // Un professeur qui n'accepte que ses classes : introuvable et injoignable pour un inconnu
    await autreProf.patch(`${API}/comptes/moi`).send({ messagesDe: 'CLASSE' }).expect(200);
    const { body: apres } = await eleve.get(`${API}/messages/recherche?q=${autreProfInfos.pseudo}`).expect(200);
    assert.equal(apres.some((u) => u.id === autreProfInfos.id), false);
    await eleve.post(`${API}/messages/${autreProfInfos.id}`).send({ texte: 'Bonjour' }).expect(404);
    await autreProf.patch(`${API}/comptes/moi`).send({ messagesDe: 'TOUS' }).expect(200);
    await eleve.post(`${API}/messages/${autreProfInfos.id}`).send({ texte: 'Bonjour' }).expect(201);
  });

  it('bloquer : plus aucun message dans les deux sens, plus dans la recherche ; débloquer', async () => {
    await autreEleve.put(`${API}/messages/${eleveInfos.id}/blocage`).expect(200);
    await eleve.post(`${API}/messages/${autreEleveInfos.id}`).send({ texte: 'Tu es là ?' }).expect(404);
    await autreEleve.post(`${API}/messages/${eleveInfos.id}`).send({ texte: 'Non' }).expect(404);
    const { body: fil } = await autreEleve.get(`${API}/messages/${eleveInfos.id}`).expect(200);
    assert.deepEqual([fil.bloque, fil.peutRepondre], [true, false]);
    const { body: trouves } = await eleve.get(`${API}/messages/recherche?q=${autreEleveInfos.pseudo}`).expect(200);
    assert.equal(trouves.length, 0);
    await eleve.put(`${API}/messages/${adminInfos.id}/blocage`).expect(409);
    await autreEleve.delete(`${API}/messages/${eleveInfos.id}/blocage`).expect(200);
    await eleve.post(`${API}/messages/${autreEleveInfos.id}`).send({ texte: 'Tu es là ?' }).expect(201);
  });

  it('signaler un message reçu ; l’administration le traite et l’efface', async () => {
    const { body: fil } = await autreEleve.get(`${API}/messages/${eleveInfos.id}`).expect(200);
    const recu = fil.messages.find((m) => !m.deMoi);
    await eleve.post(`${API}/signalements`).send({ messageId: recu.id, motif: 'Spam' }).expect(404);     // pas à lui
    await autreEleve.post(`${API}/signalements`).send({ messageId: recu.id, motif: 'x' }).expect(400);
    await autreEleve.post(`${API}/signalements`).send({ messageId: recu.id, motif: 'Il insiste trop' }).expect(201);
    await eleve.get(`${API}/admin/signalements`).expect(403);
    const { body: liste } = await admin.get(`${API}/admin/signalements`).expect(200);
    assert.deepEqual([liste.length, liste[0].auteur, liste[0].type, liste[0].traite], [1, eleveInfos.pseudo, 'PRIVE', false]);
    await admin.patch(`${API}/admin/signalements/${liste[0].id}`).send({ effacerMessage: true }).expect(200);
    const { body: apres } = await autreEleve.get(`${API}/messages/${eleveInfos.id}`).expect(200);
    assert.match(apres.messages.find((m) => m.id === recu.id).texte, /effacé/);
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

describe('Discussion de classe', () => {
  it('les élèves et le professeur écrivent ; non lus ; un inconnu n’y a pas accès', async () => {
    await eleve.post(`${API}/discussions/${classe.id}`).send({ texte: 'Qui a compris l’exercice 2 ?' }).expect(201);
    await prof.post(`${API}/discussions/${classe.id}`).send({ texte: 'On le corrige demain.' }).expect(201);
    const { body: compteurs } = await autreEleve.get(`${API}/messages/compteurs`).expect(200);
    assert.ok(compteurs.messages >= 2);
    const { body: liste } = await autreEleve.get(`${API}/discussions`).expect(200);
    assert.deepEqual([liste.length, liste[0].nonLus, liste[0].prof], [1, 2, false]);
    const { body: fil } = await autreEleve.get(`${API}/discussions/${classe.id}`).expect(200);
    assert.deepEqual(fil.messages.map((m) => m.roleAuteur), ['JOUEUR', 'CREATEUR']);
    const { body: lu } = await autreEleve.get(`${API}/discussions`).expect(200);
    assert.equal(lu[0].nonLus, 0);
    await autreProf.get(`${API}/discussions/${classe.id}`).expect(404);
    await autreProf.post(`${API}/discussions/${classe.id}`).send({ texte: 'Intrus' }).expect(404);
    await eleve.post(`${API}/discussions/${classe.id}`).send({ texte: ' ' }).expect(400);
  });

  it('le professeur ferme la discussion et efface un message ; chacun efface le sien ; signaler', async () => {
    const { body: fil } = await prof.get(`${API}/discussions/${classe.id}`).expect(200);
    const duEleve = fil.messages.find((m) => m.roleAuteur === 'JOUEUR');
    await autreEleve.delete(`${API}/discussions/${classe.id}/messages/${duEleve.id}`).expect(404);
    await autreEleve.post(`${API}/signalements`).send({ messageClasseId: duEleve.id, motif: 'Hors sujet' }).expect(201);
    await prof.delete(`${API}/discussions/${classe.id}/messages/${duEleve.id}`).expect(204);
    const { body: apres } = await eleve.get(`${API}/discussions/${classe.id}`).expect(200);
    assert.deepEqual([apres.messages[0].efface, apres.messages[0].texte], [true, null]);
    await eleve.patch(`${API}/createur/classes/${classe.id}/discussion`).send({ ouverte: false }).expect(403);
    await prof.patch(`${API}/createur/classes/${classe.id}/discussion`).send({ ouverte: false }).expect(200);
    await eleve.post(`${API}/discussions/${classe.id}`).send({ texte: 'Allô ?' }).expect(409);
    await prof.post(`${API}/discussions/${classe.id}`).send({ texte: 'Discussion fermée pendant l’examen.' }).expect(201);
    await prof.patch(`${API}/createur/classes/${classe.id}/discussion`).send({ ouverte: true }).expect(200);
    const { body: m } = await eleve.post(`${API}/discussions/${classe.id}`).send({ texte: 'Merci !' }).expect(201);
    await eleve.delete(`${API}/discussions/${classe.id}/messages/${m.id}`).expect(204);
  });
});

