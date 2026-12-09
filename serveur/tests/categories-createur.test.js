import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, UUID_INCONNU, invite, creerCompte, creerQuizPublie, bonnesReponses, viderBase, fermerConnexions,
} from './aide/api.js';

let admin;
let createur;
let autreCreateur;
let joueur;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
  ({ agent: autreCreateur } = await creerCompte('CREATEUR'));
  ({ agent: joueur } = await creerCompte('JOUEUR'));
});
after(fermerConnexions);

describe('Catégories proposées par les créateurs', () => {
  it('un créateur ajoute une catégorie, visible de tous et utilisable pour ses quiz', async () => {
    const { body } = await createur.post(`${API}/createur/categories`).send({ nom: '  Algorithmique  ' }).expect(201);
    assert.equal(body.nom, 'Algorithmique');
    const { body: publiques } = await invite().get(`${API}/categories`).expect(200);
    assert.ok(publiques.some((c) => c.id === body.id));
  });

  it('liste de l’espace : « modifiable » seulement pour les siennes (tout pour l’admin)', async () => {
    const { body: mienne } = await createur.post(`${API}/createur/categories`).send({ nom: 'Bases de données' }).expect(201);
    const { body: vueCreateur } = await createur.get(`${API}/createur/categories`).expect(200);
    const { body: vueAutre } = await autreCreateur.get(`${API}/createur/categories`).expect(200);
    const { body: vueAdmin } = await admin.get(`${API}/createur/categories`).expect(200);
    assert.equal(vueCreateur.find((c) => c.id === mienne.id).modifiable, true);
    assert.equal(vueAutre.find((c) => c.id === mienne.id).modifiable, false);
    assert.ok(vueAdmin.every((c) => c.modifiable));
    assert.ok(vueCreateur.every((c) => typeof c.nombreQuiz === 'number'));
  });

  it('renommer : le créateur la sienne, l’admin toutes ; 404 pour celle d’un autre', async () => {
    const { body: c } = await createur.post(`${API}/createur/categories`).send({ nom: 'Python' }).expect(201);
    await createur.patch(`${API}/createur/categories/${c.id}`).send({ nom: 'Python 3' }).expect(200);
    await autreCreateur.patch(`${API}/createur/categories/${c.id}`).send({ nom: 'Piraté' }).expect(404);
    const { body } = await admin.patch(`${API}/createur/categories/${c.id}`).send({ nom: 'Langage Python' }).expect(200);
    assert.equal(body.nom, 'Langage Python');
    // Une catégorie de départ (sans créateur) : seul l'admin peut la renommer
    const { body: toutes } = await admin.get(`${API}/createur/categories`).expect(200);
    const depart = toutes.find((x) => x.nom === 'Réseau');
    await createur.patch(`${API}/createur/categories/${depart.id}`).send({ nom: 'Réseaux' }).expect(404);
    await admin.patch(`${API}/createur/categories/${depart.id}`).send({ nom: 'Réseaux' }).expect(200);
  });

  it('400 nom invalide, 409 doublon, 403 pour un joueur, 401 pour un invité', async () => {
    await createur.post(`${API}/createur/categories`).send({ nom: 'x' }).expect(400);
    await createur.post(`${API}/createur/categories`).send({ nom: 'JavaScript' }).expect(409);
    await createur.patch(`${API}/createur/categories/${UUID_INCONNU}`).send({ nom: 'Valide' }).expect(404);
    await joueur.post(`${API}/createur/categories`).send({ nom: 'Triche' }).expect(403);
    await invite().get(`${API}/createur/categories`).expect(401);
  });
});

describe('Exports par catégorie (parties de MES quiz seulement)', () => {
  // Une partie complète en invité, toutes les réponses justes
  async function jouer(quiz) {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    let question = body.question;
    while (question) {
      const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: bonnesReponses(quiz, question.id) }).expect(200);
      question = r.questionSuivante;
    }
  }

  it('le créateur ne reçoit que les parties de ses quiz, filtrables par catégorie', async () => {
    const { body: cat } = await createur.post(`${API}/createur/categories`).send({ nom: 'Export' }).expect(201);
    const mien = await creerQuizPublie(createur, admin, { titre: 'Mon quiz exporté', categorieId: cat.id });
    const autre = await creerQuizPublie(autreCreateur, admin, { titre: 'Quiz d’un autre', categorieId: cat.id });
    await jouer(mien);
    await jouer(autre);

    const { body: tout } = await createur.get(`${API}/createur/parties`).expect(200);
    assert.ok(tout.parties.length >= 1);
    assert.ok(tout.parties.every((p) => p.quiz !== 'Quiz d’un autre'));

    const { body: filtre } = await createur.get(`${API}/createur/parties?categorieId=${cat.id}`).expect(200);
    assert.equal(filtre.parties.length, 1);
    assert.equal(filtre.parties[0].categorie, 'Export');
    assert.equal(filtre.parties[0].quiz, 'Mon quiz exporté');
    assert.ok(!('email' in filtre.parties[0]));

    // L'admin, lui, voit toute la catégorie, tous créateurs confondus
    const { body: vueAdmin } = await admin.get(`${API}/admin/parties?categorieId=${cat.id}`).expect(200);
    assert.equal(vueAdmin.parties.length, 2);
  });

  it('400 pour une catégorie mal formée ; 403 pour un joueur', async () => {
    await createur.get(`${API}/createur/parties?categorieId=pas-un-uuid`).expect(400);
    await joueur.get(`${API}/createur/parties`).expect(403);
  });
});

describe('Pseudo sans tiret', () => {
  it('400 pour un pseudo avec un tiret (danger dans un export CSV)', async () => {
    await invite().post(`${API}/comptes/inscription`)
      .send({ pseudo: '-cmd', email: 'tiret@exemple.com', motDePasse: 'mot-de-passe-long' }).expect(400);
    await invite().post(`${API}/comptes/inscription`)
      .send({ pseudo: 'jean-paul', email: 'tiret2@exemple.com', motDePasse: 'mot-de-passe-long' }).expect(400);
  });
});
