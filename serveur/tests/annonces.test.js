import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, UUID_INCONNU, creerCompte, invite, requete, viderBase, fermerConnexions } from './aide/api.js';

describe('Annonces du site', () => {
  let admin, prof;
  before(async () => {
    await viderBase();
    await requete('TRUNCATE annonce CASCADE');   // avec leurs réactions et commentaires
    admin = (await creerCompte('ADMIN')).agent;
    prof = (await creerCompte('CREATEUR')).agent;
  });
  after(fermerConnexions);

  it('seul l’administrateur écrit les annonces', async () => {
    await invite().post(`${API}/admin/annonces`).send({ titre: 'Nouveau' }).expect(401);
    await prof.post(`${API}/admin/annonces`).send({ titre: 'Nouveau' }).expect(403);
    await prof.get(`${API}/admin/annonces`).expect(403);
  });

  it('création, liste publique (actives seulement), modification, suppression', async () => {
    const { body: a } = await admin.post(`${API}/admin/annonces`)
      .send({ titre: '  Concours de janvier  ', texte: 'Inscrivez votre classe', lien: '/a-propos', bouton: 'Participer' }).expect(201);
    assert.equal(a.titre, 'Concours de janvier');
    assert.equal(a.active, true);
    const { body: b } = await admin.post(`${API}/admin/annonces`).send({ titre: 'Brouillon', active: false }).expect(201);

    const { body: publiques } = await invite().get(`${API}/annonces`).expect(200);
    assert.deepEqual(publiques.map((x) => x.titre), ['Concours de janvier']);
    assert.equal(publiques[0].active, undefined);              // le public ne voit pas les réglages

    await admin.patch(`${API}/admin/annonces/${b.id}`).send({ active: true }).expect(200);
    assert.equal((await invite().get(`${API}/annonces`)).body.length, 2);

    await admin.delete(`${API}/admin/annonces/${a.id}`).expect(204);
    await admin.delete(`${API}/admin/annonces/${a.id}`).expect(404);
    await admin.patch(`${API}/admin/annonces/${UUID_INCONNU}`).send({ titre: 'Rien' }).expect(404);
    assert.equal((await admin.get(`${API}/admin/annonces`)).body.length, 1);
  });

  it('refuse les liens dangereux, les images étrangères et les champs invalides', async () => {
    for (const lien of ['javascript:alert(1)', 'http://exemple.com', '//autre-site.com', 'data:text/html,x', 'https://a b']) {
      await admin.post(`${API}/admin/annonces`).send({ titre: 'Lien', lien }).expect(400);
    }
    await admin.post(`${API}/admin/annonces`).send({ titre: 'Image', image: 'https://ailleurs.com/x.png' }).expect(400);
    await admin.post(`${API}/admin/annonces`).send({ titre: 'ab' }).expect(400);
    await admin.post(`${API}/admin/annonces`).send({ titre: { x: 1 } }).expect(400);
    await admin.post(`${API}/admin/annonces`).send({ titre: 'Actif', active: 'oui' }).expect(400);
    await admin.post(`${API}/admin/annonces`).send({ titre: 'x'.repeat(81) }).expect(400);
    await admin.post(`${API}/admin/annonces`).send({ titre: 'Lien externe', lien: 'https://www.tiktok.com/@yummadev' }).expect(201);
  });
});
