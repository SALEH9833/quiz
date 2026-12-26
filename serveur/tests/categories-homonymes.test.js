// Catalogue : une catégorie commune et celle d'un professeur qui ont le même nom n'apparaissent qu'une fois
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, creerQuizPublie, viderBase, fermerConnexions } from './aide/api.js';

let admin;
let prof;
before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
});
after(fermerConnexions);

it('« Robotique » commune et « robotique » du professeur : un seul choix, qui trouve les deux quiz', async () => {
  // Le professeur l'a créée avant que l'administration ne crée la commune (un doublon n'est plus possible ensuite)
  const { body: perso } = await prof.post(`${API}/createur/categories`).send({ nom: 'robotique' }).expect(201);
  const { body: commune } = await admin.post(`${API}/admin/categories`).send({ nom: 'Robotique' }).expect(201);
  await creerQuizPublie(prof, admin, { titre: 'Quiz commun', categorieId: commune.id });
  await creerQuizPublie(prof, admin, { titre: 'Quiz perso', categorieId: perso.id });

  const { body: categories } = await invite().get(`${API}/categories`).expect(200);
  const robotique = categories.filter((c) => c.nom.toLowerCase() === 'robotique');
  assert.equal(robotique.length, 1);
  assert.equal(robotique[0].id, commune.id);                       // la commune passe d'abord

  for (const id of [commune.id, perso.id]) {
    const { body } = await invite().get(`${API}/quiz?categorie=${id}`).expect(200);
    assert.deepEqual(body.quiz.map((q) => q.titre).sort(), ['Quiz commun', 'Quiz perso']);
  }
});

it('une catégorie ne se crée pas deux fois : ni une commune, ni une des siennes écrite autrement', async () => {
  await admin.post(`${API}/admin/categories`).send({ nom: 'Réseaux' }).expect(201);
  for (const nom of ['Réseaux', 'reseaux', '  RÉSEAUX ']) {
    const { body } = await prof.post(`${API}/createur/categories`).send({ nom }).expect(409);
    assert.equal(body.code, 'CATEGORIE_EXISTANTE');
    assert.match(body.message ?? body.erreur ?? JSON.stringify(body), /tout le site/);
  }
  const { body: maths } = await prof.post(`${API}/createur/categories`).send({ nom: 'Géométrie spatiale' }).expect(201);
  await prof.post(`${API}/createur/categories`).send({ nom: 'geometrie  spatiale' }).expect(409);
  const { body: algebre } = await prof.post(`${API}/createur/categories`).send({ nom: 'Algèbre' }).expect(201);
  await prof.patch(`${API}/createur/categories/${algebre.id}`).send({ nom: 'GÉOMÉTRIE SPATIALE' }).expect(409);
  await prof.patch(`${API}/createur/categories/${algebre.id}`).send({ nom: 'Réseaux' }).expect(409);
  await prof.patch(`${API}/createur/categories/${maths.id}`).send({ nom: 'Géométrie spatiale' }).expect(200);   // la sienne, inchangée
  // Un autre professeur peut avoir sa propre « Mathématiques »
  const { agent: autre } = await creerCompte('CREATEUR');
  await autre.post(`${API}/createur/categories`).send({ nom: 'Géométrie spatiale' }).expect(201);
});
