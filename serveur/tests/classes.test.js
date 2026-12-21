import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, UUID_INCONNU, MOT_DE_PASSE, invite, creerCompte, viderBase, fermerConnexions } from './aide/api.js';
import { boiteDeTest } from '../src/courriel.js';

let prof;
let autreProf;
let eleve;
let eleveInfos;

const dernierMail = (email) => boiteDeTest.findLast((m) => m.a === email);
const jetonBienvenue = (email) => dernierMail(email)?.texte.match(/\/bienvenue\/([A-Za-z0-9_-]{43})/)?.[1];

before(async () => {
  await viderBase();
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  ({ agent: eleve, utilisateur: eleveInfos } = await creerCompte('JOUEUR'));
});
after(fermerConnexions);

const creerClasse = (nom = `Classe ${Math.random().toString(36).slice(2, 7)}`) =>
  prof.post(`${API}/createur/classes`).send({ nom }).expect(201).then((r) => r.body);

describe('Classes : le professeur', () => {
  it('crée une classe avec un code d’invitation, la renomme, la liste', async () => {
    const c = await creerClasse('ISIR 2026');
    assert.match(c.codeInvitation, /^[A-Z2-9]{8}$/);
    await prof.patch(`${API}/createur/classes/${c.id}`).send({ nom: 'ISIR 2026 groupe A' }).expect(204);
    const { body } = await prof.get(`${API}/createur/classes`).expect(200);
    assert.ok(body.some((x) => x.nom === 'ISIR 2026 groupe A' && x.nombreEleves === 0));
  });

  it('400 nom trop court, 409 même nom, 404 la classe d’un autre, 403 un élève', async () => {
    await prof.post(`${API}/createur/classes`).send({ nom: 'A' }).expect(400);
    await creerClasse('Doublon');
    await prof.post(`${API}/createur/classes`).send({ nom: 'Doublon' }).expect(409);
    const c = await creerClasse();
    await autreProf.get(`${API}/createur/classes/${c.id}`).expect(404);
    await autreProf.delete(`${API}/createur/classes/${c.id}`).expect(404);
    await eleve.get(`${API}/createur/classes`).expect(403);
    await prof.get(`${API}/createur/classes/${UUID_INCONNU}`).expect(404);
  });

  it('nouveau code, code fermé : l’ancien ne marche plus', async () => {
    const c = await creerClasse();
    const { body } = await prof.post(`${API}/createur/classes/${c.id}/code`).expect(200);
    assert.notEqual(body.code, c.codeInvitation);
    await invite().get(`${API}/classes/invitation/${c.codeInvitation}`).expect(404);
    await prof.delete(`${API}/createur/classes/${c.id}/code`).expect(204);
    await invite().get(`${API}/classes/invitation/${body.code}`).expect(404);
  });
});

describe('Classes : l’élève rejoint avec le code', () => {
  it('voit la classe avant de se connecter, puis la rejoint une fois', async () => {
    const c = await creerClasse('Maths 1');
    const { body: infos } = await invite().get(`${API}/classes/invitation/${c.codeInvitation.toLowerCase()}`).expect(200);
    assert.equal(infos.nom, 'Maths 1');
    await invite().post(`${API}/classes/invitation/${c.codeInvitation}`).expect(401);
    const { body } = await eleve.post(`${API}/classes/invitation/${c.codeInvitation}`).expect(200);
    assert.equal(body.deja, false);
    const { body: encore } = await eleve.post(`${API}/classes/invitation/${c.codeInvitation}`).expect(200);
    assert.equal(encore.deja, true);
    const { body: miennes } = await eleve.get(`${API}/mes-classes`).expect(200);
    assert.ok(miennes.some((x) => x.nom === 'Maths 1'));
    const { body: detail } = await prof.get(`${API}/createur/classes/${c.id}`).expect(200);
    assert.equal(detail.eleves.length, 1);
    assert.equal(detail.eleves[0].active, true);
    // Un professeur ne rejoint pas une classe comme élève
    await autreProf.post(`${API}/classes/invitation/${c.codeInvitation}`).expect(403);
  });

  it('un élève n’a qu’une classe, ne la quitte pas lui-même ; retiré par le professeur, il peut en rejoindre une autre', async () => {
    const autre = await creerClasse('Autre classe');
    const r = await eleve.post(`${API}/classes/invitation/${autre.codeInvitation}`).expect(409);
    assert.equal(r.body.code, 'DEJA_UNE_CLASSE');
    assert.match(r.body.erreur, /Maths 1/);
    const { body: moi } = await eleve.get(`${API}/comptes/moi`).expect(200);
    assert.equal(moi.classe.nom, 'Maths 1');
    await eleve.delete(`${API}/mes-classes/${moi.classe.id}`).expect(404);            // plus de « quitter »
    await prof.delete(`${API}/createur/classes/${moi.classe.id}/eleves/${eleveInfos.id}`).expect(204);
    const { body: sans } = await eleve.get(`${API}/comptes/moi`).expect(200);
    assert.equal(sans.classe, null);
    await eleve.post(`${API}/classes/invitation/${autre.codeInvitation}`).expect(200);
    // Un élève déjà dans une classe n'est pas importé dans une autre
    const troisieme = await creerClasse();
    const { body } = await prof.post(`${API}/createur/classes/${troisieme.id}/eleves/import`)
      .send({ eleves: [{ prenom: 'Joueur', email: eleveInfos.email }] }).expect(200);
    assert.match(body.erreurs[0].erreur, /déjà dans la classe « Autre classe »/);
    await prof.delete(`${API}/createur/classes/${autre.id}/eleves/${eleveInfos.id}`).expect(204);
  });
});

describe('Classes : importer une liste', () => {
  it('crée les comptes manquants, ajoute les existants, envoie les e-mails', async () => {
    const c = await creerClasse('Import');
    const { body } = await prof.post(`${API}/createur/classes/${c.id}/eleves/import`).send({
      eleves: [
        { prenom: 'Amina', nom: 'Benali', email: 'amina.benali@exemple.com' },
        { prenom: 'Élodie', nom: 'Dupré', email: 'ELODIE@exemple.com' },
        { prenom: 'Joueur', nom: 'Existant', email: eleveInfos.email },
      ],
    }).expect(200);
    assert.deepEqual({ crees: body.crees, ajoutes: body.ajoutes, deja: body.deja, erreurs: body.erreurs.length }, { crees: 2, ajoutes: 1, deja: 0, erreurs: 0 });

    const { body: detail } = await prof.get(`${API}/createur/classes/${c.id}`).expect(200);
    const amina = detail.eleves.find((e) => e.email === 'amina.benali@exemple.com');
    assert.equal(amina.pseudo, 'amina_b');
    assert.equal(amina.active, false);                      // pas encore de mot de passe
    assert.equal(detail.eleves.find((e) => e.email === 'elodie@exemple.com').pseudo, 'elodie_d');
    assert.match(dernierMail(eleveInfos.email).sujet, /ajouté à la classe Import/);

    // Le lien de l'e-mail : choisir son mot de passe, puis se connecter
    const jeton = jetonBienvenue('amina.benali@exemple.com');
    assert.ok(jeton);
    await invite().post(`${API}/comptes/reinitialiser`).send({ jeton, nouveauMotDePasse: MOT_DE_PASSE }).expect(204);
    await invite().post(`${API}/comptes/connexion`).send({ email: 'amina.benali@exemple.com', motDePasse: MOT_DE_PASSE }).expect(200);
    const { body: apres } = await prof.get(`${API}/createur/classes/${c.id}`).expect(200);
    assert.equal(apres.eleves.find((e) => e.pseudo === 'amina_b').active, true);
  });

  it('réimporter : déjà dans la classe ; un homonyme reçoit un autre pseudo', async () => {
    const c = await creerClasse();
    const { body } = await prof.post(`${API}/createur/classes/${c.id}/eleves/import`).send({
      eleves: [{ prenom: 'Amina', nom: 'Benali', email: 'amina.benali@exemple.com' }, { prenom: 'Amina', nom: 'Bouzid', email: 'amina.bouzid@exemple.com' }],
    }).expect(200);
    assert.equal(body.crees, 1);
    const { body: detail } = await prof.get(`${API}/createur/classes/${c.id}`).expect(200);
    assert.equal(detail.eleves.find((e) => e.email === 'amina.bouzid@exemple.com').pseudo, 'amina_b2');
    const { body: encore } = await prof.post(`${API}/createur/classes/${c.id}/eleves/import`).send({
      eleves: [{ prenom: 'Amina', nom: 'Bouzid', email: 'amina.bouzid@exemple.com' }],
    }).expect(200);
    assert.equal(encore.deja, 1);
  });

  it('renvoie le lien d’activation à un élève qui ne l’a pas utilisé', async () => {
    const c = await creerClasse();
    await prof.post(`${API}/createur/classes/${c.id}/eleves/import`).send({ eleves: [{ prenom: 'Yanis', email: 'yanis@exemple.com' }] }).expect(200);
    const { body } = await prof.get(`${API}/createur/classes/${c.id}`).expect(200);
    const yanis = body.eleves[0];
    const avant = boiteDeTest.length;
    await prof.post(`${API}/createur/classes/${c.id}/eleves/${yanis.id}/activation`).expect(204);
    assert.equal(boiteDeTest.length, avant + 1);
    await prof.post(`${API}/createur/classes/${c.id}/eleves/${eleveInfos.id}/activation`).expect(404);
  });

  it('400 : prénom manquant, e-mail invalide, doublon dans la liste, trop d’élèves ; un compte professeur est refusé', async () => {
    const c = await creerClasse();
    const importer = (eleves) => prof.post(`${API}/createur/classes/${c.id}/eleves/import`).send({ eleves });
    await importer([]).expect(400);
    await importer([{ prenom: '', email: 'a@exemple.com' }]).expect(400);
    await importer([{ prenom: 'Ali', email: 'pas-un-email' }]).expect(400);
    await importer([{ prenom: 'Ali', email: 'ali@exemple.com' }, { prenom: 'Ali', email: 'ALI@exemple.com' }]).expect(400);
    await importer(Array.from({ length: 201 }, (_, i) => ({ prenom: 'Ali', email: `ali${i}@exemple.com` }))).expect(400);
    const { body } = await importer([{ prenom: 'Prof', email: 'createur_2@exemple.com' }]).expect(200);
    assert.equal(body.erreurs.length, 1);
  });
});

describe('Classes : un élève désigné professeur', () => {
  it('l’administration le nomme professeur : il quitte sa classe, et ne demande plus rien', async () => {
    const { agent: admin } = await creerCompte('ADMIN');
    const { agent: futur, utilisateur } = await creerCompte('JOUEUR');
    const c = await creerClasse();
    await futur.post(`${API}/classes/invitation/${c.codeInvitation}`).expect(200);
    const r = await futur.post(`${API}/professeurs/demandes`).send({ etablissement: 'EST Safi', matiere: 'Réseaux' });
    assert.equal(r.status, 403);
    await admin.patch(`${API}/admin/utilisateurs/${utilisateur.id}`).send({ role: 'CREATEUR' }).expect(200);
    const { body } = await prof.get(`${API}/createur/classes/${c.id}`).expect(200);
    assert.equal(body.eleves.length, 0);
  });
});
