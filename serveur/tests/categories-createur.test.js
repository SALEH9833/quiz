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

describe('Catégories : chacun les siennes (v1.2)', () => {
  it('un créateur ajoute une catégorie : à lui seul ; un autre ne la voit pas et ne peut pas l’utiliser', async () => {
    const { body } = await createur.post(`${API}/createur/categories`).send({ nom: '  Algorithmique  ' }).expect(201);
    assert.equal(body.nom, 'Algorithmique');
    const { body: vue } = await createur.get(`${API}/createur/categories`).expect(200);
    const mienne = vue.categories.find((c) => c.id === body.id);
    assert.deepEqual([mienne.parMoi, mienne.modifiable, mienne.commune], [true, true, false]);
    const { body: vueAutre } = await autreCreateur.get(`${API}/createur/categories`).expect(200);
    assert.ok(!vueAutre.categories.some((c) => c.id === body.id));
    // Les communes sont visibles de tous, non modifiables par un créateur
    assert.ok(vueAutre.categories.some((c) => c.commune && c.nom === 'JavaScript' && !c.modifiable));
    // Un quiz d'un autre ne peut pas être rangé dans ma catégorie
    await autreCreateur.post(`${API}/createur/quiz`)
      .send({ titre: 'Intrus', niveau: 'FACILE', categorieId: body.id }).expect(400);
    // Pas encore de quiz publié dedans : absente du filtre du catalogue
    const { body: publiques } = await invite().get(`${API}/categories`).expect(200);
    assert.ok(!publiques.some((c) => c.id === body.id));
    assert.ok(publiques.some((c) => c.nom === 'JavaScript'));
  });

  it('deux professeurs peuvent avoir chacun « Révisions » ; un même professeur, non (409)', async () => {
    await createur.post(`${API}/createur/categories`).send({ nom: 'Révisions' }).expect(201);
    await autreCreateur.post(`${API}/createur/categories`).send({ nom: 'Révisions' }).expect(201);
    await createur.post(`${API}/createur/categories`).send({ nom: 'révisions' }).expect(409);
  });

  it('supprimer : directement, ses quiz passent dans « Sans catégorie » ; 404 pour celle d’un autre', async () => {
    const { body: c } = await createur.post(`${API}/createur/categories`).send({ nom: 'À supprimer' }).expect(201);
    const { body: q } = await createur.post(`${API}/createur/quiz`)
      .send({ titre: 'Quiz rangé', niveau: 'FACILE', categorieId: c.id }).expect(201);
    await autreCreateur.delete(`${API}/createur/categories/${c.id}`).expect(404);
    const { body } = await createur.delete(`${API}/createur/categories/${c.id}`).expect(200);
    assert.equal(body.quizDeplaces, 1);
    const { body: quiz } = await createur.get(`${API}/createur/quiz/${q.id}`).expect(200);
    assert.equal(quiz.categorieId, null);
    const { body: liste } = await createur.get(`${API}/createur/quiz`).expect(200);
    assert.equal(liste.find((x) => x.id === q.id).categorie, 'Sans catégorie');
    const { body: vue } = await createur.get(`${API}/createur/categories`).expect(200);
    assert.ok(vue.sansCategorie >= 1);
    // Une catégorie commune : seul l'admin la supprime
    const commune = vue.categories.find((x) => x.commune);
    await createur.delete(`${API}/createur/categories/${commune.id}`).expect(404);
  });

  it('un quiz « Sans catégorie », puis rangé ; on peut le remettre sans catégorie', async () => {
    const { body: q } = await createur.post(`${API}/createur/quiz`).send({ titre: 'Sans rien', niveau: 'FACILE' }).expect(201);
    assert.equal(q.categorieId, null);
    const { body: vue } = await createur.get(`${API}/createur/categories`).expect(200);
    const js = vue.categories.find((c) => c.nom === 'JavaScript');
    await createur.patch(`${API}/createur/quiz/${q.id}`).send({ categorieId: js.id }).expect(200);
    const { body: q2 } = await createur.patch(`${API}/createur/quiz/${q.id}`).send({ categorieId: null }).expect(200);
    assert.equal(q2.categorieId, null);
    await createur.patch(`${API}/createur/quiz/${q.id}`).send({ categorieId: 'pas-un-uuid' }).expect(400);
  });

  it('renommer : le créateur la sienne, l’admin toutes ; 404 pour celle d’un autre', async () => {
    const { body: c } = await createur.post(`${API}/createur/categories`).send({ nom: 'Python' }).expect(201);
    await createur.patch(`${API}/createur/categories/${c.id}`).send({ nom: 'Python 3' }).expect(200);
    await autreCreateur.patch(`${API}/createur/categories/${c.id}`).send({ nom: 'Piraté' }).expect(404);
    const { body } = await admin.patch(`${API}/createur/categories/${c.id}`).send({ nom: 'Langage Python' }).expect(200);
    assert.equal(body.nom, 'Langage Python');
    const { body: toutes } = await admin.get(`${API}/createur/categories`).expect(200);
    assert.ok(toutes.categories.every((x) => x.modifiable));
    const depart = toutes.categories.find((x) => x.nom === 'Réseau');
    await createur.patch(`${API}/createur/categories/${depart.id}`).send({ nom: 'Réseaux' }).expect(404);
    await admin.patch(`${API}/createur/categories/${depart.id}`).send({ nom: 'Réseaux' }).expect(200);
  });

  it('400 nom invalide, 409 doublon avec une commune ? non : une personnelle peut porter le nom d’une commune', async () => {
    await createur.post(`${API}/createur/categories`).send({ nom: 'x' }).expect(400);
    await createur.post(`${API}/createur/categories`).send({ nom: 'JavaScript' }).expect(201);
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
    const autre = await creerQuizPublie(autreCreateur, admin, { titre: 'Quiz d’un autre' });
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

    // L'admin, lui, voit les parties de tous les créateurs
    const { body: vueAdmin } = await admin.get(`${API}/admin/parties?categorieId=${cat.id}`).expect(200);
    assert.equal(vueAdmin.parties.length, 1);
    const { body: vueAutre } = await admin.get(`${API}/admin/parties?quizId=${autre.id}`).expect(200);
    assert.equal(vueAutre.parties.length, 1);
  });

  it('filtres v1.2 : type (QUIZ, SESSION), période, « sans catégorie »', async () => {
    const quiz = await creerQuizPublie(createur, admin, { titre: 'Filtré', categorieId: null });
    await jouer(quiz);                                                          // une partie en ligne
    const { body: s } = await createur.post(`${API}/createur/sessions`).send({ quizId: quiz.id }).expect(201);
    const eleve = invite();
    await eleve.post(`${API}/sessions/${s.code}/participants`).send({ participant: 'Inès' }).expect(201);
    await createur.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    await eleve.post(`${API}/sessions/participant/commencer`).expect(201);
    await createur.post(`${API}/createur/sessions/${s.id}/fermer`).expect(204);   // la partie se termine

    const lire = async (q) => (await createur.get(`${API}/createur/parties?${q}`).expect(200)).body.parties.filter((p) => p.quiz === 'Filtré');
    assert.equal((await lire('categorieId=sans')).length, 2);
    assert.deepEqual((await lire('type=SESSION')).map((p) => [p.joueur, p.type]), [['Inès', 'SESSION']]);
    assert.equal((await lire('type=QUIZ')).length, 1);
    assert.equal((await lire('type=EXAMEN')).length, 0);
    const aujourdhui = new Date().toISOString().slice(0, 10);
    assert.equal((await lire(`du=${aujourdhui}&au=${aujourdhui}`)).length, 2);
    assert.equal((await lire('du=2099-01-01')).length, 0);
    const { body: r } = await createur.get(`${API}/createur/quiz/${quiz.id}/parties?type=SESSION`).expect(200);
    assert.equal(r.parties.length, 1);
    await createur.get(`${API}/createur/parties?type=AUTRE`).expect(400);
    await createur.get(`${API}/createur/parties?du=10/12/2026`).expect(400);
    await createur.get(`${API}/createur/parties?du=2026-12-10&au=2026-12-01`).expect(400);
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
