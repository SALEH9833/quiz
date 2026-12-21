import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, UUID_INCONNU, invite, creerCompte, viderBase, fermerConnexions } from './aide/api.js';

let admin;
let joueur;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: joueur } = await creerCompte('JOUEUR'));
});
after(fermerConnexions);

describe('Avis sur le site', () => {
  it('avec ou sans compte ; publié tout de suite ; l’administration relit, retire ; moyenne des avis publiés', async () => {
    await joueur.post(`${API}/avis`).send({ note: 5, texte: 'Mes élèves adorent le mode direct.' }).expect(201);
    await invite().post(`${API}/avis`).send({ note: 3, texte: 'Pratique, mais il manque des quiz.', nom: 'Karim' }).expect(201);

    const { body: tous } = await admin.get(`${API}/admin/avis`).expect(200);
    assert.equal(tous.length, 2);
    assert.ok(tous.every((a) => a.publie && !a.vu));
    const { body: garde } = await admin.patch(`${API}/admin/avis/${tous[0].id}`).send({}).expect(200);
    assert.deepEqual([garde.publie, garde.vu], [true, true]);
    let { body } = await invite().get(`${API}/avis`).expect(200);
    assert.deepEqual([body.nombre, body.moyenne], [2, 4]);
    const karim = body.avis.find((a) => a.auteur === 'Karim');
    assert.equal(karim.roleAuteur, 'VISITEUR');
    assert.equal(karim.emailAuteur, undefined);

    await admin.patch(`${API}/admin/avis/${karim.id}`).send({ publie: false }).expect(200);
    ({ body } = await invite().get(`${API}/avis`).expect(200));
    assert.deepEqual([body.nombre, body.moyenne], [1, 5]);
    await admin.delete(`${API}/admin/avis/${karim.id}`).expect(204);
    await admin.delete(`${API}/admin/avis/${karim.id}`).expect(404);
  });

  it('400 : note, texte, nom, lien sans compte', async () => {
    await invite().post(`${API}/avis`).send({ note: 6, texte: 'Très bien fait' }).expect(400);
    await invite().post(`${API}/avis`).send({ note: 2.5, texte: 'Très bien fait' }).expect(400);
    await invite().post(`${API}/avis`).send({ note: 4, texte: 'ok' }).expect(400);
    await invite().post(`${API}/avis`).send({ note: 4, texte: 'x'.repeat(501) }).expect(400);
    await invite().post(`${API}/avis`).send({ note: 4, texte: 'Venez sur https://exemple.ru' }).expect(400);
  });

  it('l’administration seulement : modérer', async () => {
    await joueur.get(`${API}/admin/avis`).expect(403);
    await invite().get(`${API}/admin/avis`).expect(401);
    await admin.patch(`${API}/admin/avis/${UUID_INCONNU}`).send({ publie: true }).expect(404);
    await admin.patch(`${API}/admin/avis/${UUID_INCONNU}`).send({ publie: 'oui' }).expect(400);
  });
});
