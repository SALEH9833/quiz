import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, UUID_INCONNU, invite, creerCompte, viderBase, fermerConnexions } from './aide/api.js';

let admin;
let joueur;
let autre;
let annonce;
let masquee;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: joueur } = await creerCompte('JOUEUR'));
  ({ agent: autre } = await creerCompte('JOUEUR'));
  ({ body: annonce } = await admin.post(`${API}/admin/annonces`).send({ titre: 'Nouveau : les classes', texte: 'Créez vos classes.' }).expect(201));
  ({ body: masquee } = await admin.post(`${API}/admin/annonces`).send({ titre: 'Brouillon', active: false }).expect(201));
});
after(fermerConnexions);

describe('Annonces : j’aime et je n’aime pas', () => {
  it('une réaction par personne, qu’elle peut changer ou retirer', async () => {
    let { body } = await joueur.put(`${API}/annonces/${annonce.id}/reaction`).send({ valeur: 1 }).expect(200);
    assert.deepEqual([body.jaime, body.jaimePas, body.maReaction], [1, 0, 1]);
    ({ body } = await autre.put(`${API}/annonces/${annonce.id}/reaction`).send({ valeur: -1 }).expect(200));
    assert.deepEqual([body.jaime, body.jaimePas, body.maReaction], [1, 1, -1]);
    ({ body } = await joueur.put(`${API}/annonces/${annonce.id}/reaction`).send({ valeur: -1 }).expect(200));
    assert.deepEqual([body.jaime, body.jaimePas], [0, 2]);
    ({ body } = await joueur.put(`${API}/annonces/${annonce.id}/reaction`).send({ valeur: 0 }).expect(200));
    assert.deepEqual([body.jaime, body.jaimePas, body.maReaction], [0, 1, 0]);
    const { body: tous } = await invite().get(`${API}/annonces/interactions`).expect(200);
    assert.equal(tous.find((x) => x.id === annonce.id).jaimePas, 1);
  });

  it('sans compte : le visiteur réagit, garde sa réaction (cookie) et peut la changer', async () => {
    const visiteur = invite();
    let { body } = await visiteur.put(`${API}/annonces/${annonce.id}/reaction`).send({ valeur: 1 }).expect(200);
    assert.deepEqual([body.jaime, body.maReaction], [1, 1]);
    ({ body } = await visiteur.get(`${API}/annonces/${annonce.id}/interactions`).expect(200));
    assert.equal(body.maReaction, 1);
    ({ body } = await visiteur.put(`${API}/annonces/${annonce.id}/reaction`).send({ valeur: -1 }).expect(200));
    assert.deepEqual([body.jaime, body.jaimePas, body.maReaction], [0, 2, -1]);
    // Un autre visiteur ne voit pas cette réaction comme la sienne ; un cookie trafiqué ne compte pas
    ({ body } = await invite().get(`${API}/annonces/${annonce.id}/interactions`).expect(200));
    assert.equal(body.maReaction, 0);
    await invite().put(`${API}/annonces/${annonce.id}/reaction`).set('Cookie', 'visiteur=pas-un-uuid').send({ valeur: 1 }).expect(200);
    ({ body } = await visiteur.put(`${API}/annonces/${annonce.id}/reaction`).send({ valeur: 0 }).expect(200));
    assert.deepEqual([body.jaime, body.jaimePas, body.maReaction], [1, 1, 0]);
  });

  it('annonce « information seulement » : 403 pour réagir et commenter, absente des compteurs', async () => {
    const { body: info } = await admin.post(`${API}/admin/annonces`).send({ titre: 'Maintenance dimanche', reactions: false }).expect(201);
    assert.equal(info.reactions, false);
    await invite().put(`${API}/annonces/${info.id}/reaction`).send({ valeur: 1 }).expect(403);
    await joueur.post(`${API}/annonces/${info.id}/commentaires`).send({ texte: 'Bonjour' }).expect(403);
    const { body: tous } = await invite().get(`${API}/annonces/interactions`).expect(200);
    assert.equal(tous.some((x) => x.id === info.id), false);
    await admin.patch(`${API}/admin/annonces/${info.id}`).send({ reactions: 'non' }).expect(400);
    await admin.delete(`${API}/admin/annonces/${info.id}`).expect(204);
  });

  it('annonce masquée ou inconnue : 404 ; valeur invalide : 400', async () => {
    await invite().put(`${API}/annonces/${masquee.id}/reaction`).send({ valeur: 1 }).expect(404);
    await joueur.put(`${API}/annonces/${masquee.id}/reaction`).send({ valeur: 1 }).expect(404);
    await joueur.put(`${API}/annonces/${UUID_INCONNU}/reaction`).send({ valeur: 1 }).expect(404);
    await joueur.put(`${API}/annonces/${annonce.id}/reaction`).send({ valeur: 5 }).expect(400);
  });
});

describe('Annonces : commentaires', () => {
  it('on commente ; l’auteur efface le sien, pas celui d’un autre ; l’administration efface tout', async () => {
    const { body } = await joueur.post(`${API}/annonces/${annonce.id}/commentaires`).send({ texte: 'Super, merci !' }).expect(201);
    const mien = body.commentaires.at(-1);
    assert.equal(mien.texte, 'Super, merci !');
    assert.equal(mien.supprimable, true);
    const { body: vu } = await autre.get(`${API}/annonces/${annonce.id}/interactions`).expect(200);
    assert.equal(vu.commentaires.at(-1).supprimable, false);
    await autre.delete(`${API}/annonces/${annonce.id}/commentaires/${mien.id}`).expect(404);
    const { body: c2 } = await autre.post(`${API}/annonces/${annonce.id}/commentaires`).send({ texte: 'Message à modérer' }).expect(201);
    await admin.delete(`${API}/annonces/${annonce.id}/commentaires/${c2.commentaires.at(-1).id}`).expect(204);
    await joueur.delete(`${API}/annonces/${annonce.id}/commentaires/${mien.id}`).expect(204);
    const { body: fin } = await invite().get(`${API}/annonces/${annonce.id}/interactions`).expect(200);
    assert.equal(fin.commentaires.length, 0);
  });

  it('400 : vide ou trop long', async () => {
    await joueur.post(`${API}/annonces/${annonce.id}/commentaires`).send({ texte: ' ' }).expect(400);
    await joueur.post(`${API}/annonces/${annonce.id}/commentaires`).send({ texte: 'x'.repeat(1001) }).expect(400);
  });

  it('sans compte : un nom facultatif, pas de lien ; le visiteur efface le sien, pas celui d’un autre', async () => {
    const visiteur = invite();
    let { body } = await visiteur.post(`${API}/annonces/${annonce.id}/commentaires`).send({ texte: 'Très bonne idée', nom: '  Amina  ' }).expect(201);
    const sien = body.commentaires.at(-1);
    assert.deepEqual([sien.auteur, sien.roleAuteur, sien.supprimable], ['Amina', 'VISITEUR', true]);
    ({ body } = await invite().post(`${API}/annonces/${annonce.id}/commentaires`).send({ texte: 'Sans nom' }).expect(201));
    const anonyme = body.commentaires.at(-1);
    assert.equal(anonyme.auteur, 'Visiteur');
    await invite().post(`${API}/annonces/${annonce.id}/commentaires`).send({ texte: 'Voir www.promo-pas-chere.com' }).expect(400);
    await invite().post(`${API}/annonces/${annonce.id}/commentaires`).send({ texte: 'Salut', nom: 'x' }).expect(400);
    await visiteur.delete(`${API}/annonces/${annonce.id}/commentaires/${anonyme.id}`).expect(404);
    await invite().delete(`${API}/annonces/${annonce.id}/commentaires/${sien.id}`).expect(404);
    await visiteur.delete(`${API}/annonces/${annonce.id}/commentaires/${sien.id}`).expect(204);
    await admin.delete(`${API}/annonces/${annonce.id}/commentaires/${anonyme.id}`).expect(204);
  });
});
