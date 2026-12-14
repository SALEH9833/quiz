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
  const { body: commune } = await admin.post(`${API}/admin/categories`).send({ nom: 'Robotique' }).expect(201);
  const { body: perso } = await prof.post(`${API}/createur/categories`).send({ nom: 'robotique' }).expect(201);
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
