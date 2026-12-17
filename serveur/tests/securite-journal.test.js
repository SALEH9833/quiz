import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, MOT_DE_PASSE, creerCompte, invite, requete, viderBase, fermerConnexions } from './aide/api.js';
import { confianceProxy, estCloudflare } from '../src/securite/ipClient.js';
import express from 'express';
import request from 'supertest';
import { masquerEmail, noter } from '../src/securite/journal.js';

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
// Le journal est écrit après la réponse : on lui laisse le temps
async function journal(type, attendu = 1) {
  let lignes = [];
  for (let i = 0; i < 40; i += 1) {
    ({ rows: lignes } = await requete('SELECT * FROM journal_securite WHERE type = $1 ORDER BY id', [type]));
    if (lignes.length >= attendu) return lignes;
    await attendre(25);
  }
  return lignes;
}

describe('Adresse du visiteur derrière Cloudflare', () => {
  it('ne croit que le proxy de Render, puis les adresses de Cloudflare', () => {
    assert.equal(estCloudflare('104.16.1.1'), true);
    assert.equal(estCloudflare('::ffff:172.64.3.4'), true);
    assert.equal(estCloudflare('2606:4700::1'), true);
    assert.equal(estCloudflare('41.140.10.10'), false);         // un visiteur au Maroc
    assert.equal(estCloudflare('pas une ip'), false);
    assert.equal(confianceProxy('10.0.0.1', 0), true);           // Render, juste devant le serveur
    assert.equal(confianceProxy('162.158.1.1', 1), true);        // puis Cloudflare
    assert.equal(confianceProxy('41.140.10.10', 1), false);      // un faux X-Forwarded-For n'est pas cru
    assert.equal(confianceProxy('10.30.255.37', 1), true);       // un proxy interne de Render (adresse privée)
    assert.equal(confianceProxy('fd00::1', 2), true);
  });

  it('derrière Render (plusieurs proxys internes) puis Cloudflare : on retrouve le visiteur, pas un proxy', async () => {
    const app = express();
    app.set('trust proxy', confianceProxy);
    app.get('/ip', (req, res) => res.send(req.ip));
    // Sans Cloudflare : visiteur, puis un proxy interne de Render
    let { text } = await request(app).get('/ip').set('X-Forwarded-For', '41.140.10.10, 10.24.8.133');
    assert.equal(text, '41.140.10.10');
    // Avec Cloudflare : visiteur, serveur Cloudflare, proxy interne
    ({ text } = await request(app).get('/ip').set('X-Forwarded-For', '41.140.10.10, 172.64.3.4, 10.24.8.133'));
    assert.equal(text, '41.140.10.10');
    // Un tricheur écrit une fausse adresse à gauche : on s'arrête sur sa vraie adresse
    ({ text } = await request(app).get('/ip').set('X-Forwarded-For', '1.2.3.4, 10.0.0.9, 41.140.10.10, 10.24.8.133'));
    assert.equal(text, '41.140.10.10');
  });

  it('masque l’adresse e-mail tentée', () => {
    assert.equal(masquerEmail('Saleh@Exemple.com'), 'sa***@exemple.com');
    assert.equal(masquerEmail(42), null);
  });
});

describe('Journal de sécurité', () => {
  let admin;
  let prof;
  before(async () => {
    await viderBase();
    await requete('TRUNCATE journal_securite');
    noter.actifEnTest = true;
    ({ agent: admin } = await creerCompte('ADMIN'));
    ({ agent: prof } = await creerCompte('CREATEUR'));
  });
  after(async () => { noter.actifEnTest = false; await fermerConnexions(); });

  it('une sonde (/.env, /wp-login.php) : 404 et notée', async () => {
    await invite().get('/.env').set('User-Agent', 'robot-test').expect(404);
    await invite().get('/wp-login.php').expect(404);
    const lignes = await journal('SONDE', 2);
    assert.deepEqual(lignes.map((l) => l.chemin), ['/.env', '/wp-login.php']);
    assert.equal(lignes[0].detail, 'robot-test');
  });

  it('une connexion échouée est notée, avec l’adresse masquée ; jamais le mot de passe', async () => {
    await invite().post(`${API}/comptes/connexion`).send({ email: 'cible@exemple.com', motDePasse: 'essai-123456' }).expect(401);
    const [ligne] = await journal('CONNEXION_ECHOUEE');
    assert.equal(ligne.detail, 'ci***@exemple.com');
    assert.doesNotMatch(JSON.stringify(ligne), /essai-123456/);
  });

  it('un accès refusé à l’administration est noté', async () => {
    await prof.get(`${API}/admin/securite`).expect(403);
    await invite().get(`${API}/createur/quiz`).expect(401);
    const lignes = await journal('ACCES_REFUSE', 2);
    assert.equal(lignes.length, 2);
  });

  it('l’administrateur voit le rapport : chiffres des 24 h, adresses, événements', async () => {
    const { body } = await admin.get(`${API}/admin/securite`).expect(200);
    assert.equal(body.dernieres24h.SONDE, 2);
    assert.equal(body.dernieres24h.CONNEXION_ECHOUEE, 1);
    assert.ok(body.evenements.length >= 5);
    assert.ok(body.adresses.length >= 1);
    const { body: filtre } = await admin.get(`${API}/admin/securite?type=SONDE`).expect(200);
    assert.ok(filtre.evenements.every((e) => e.type === 'SONDE'));
    // Une connexion réussie n'est pas notée
    const { agent } = await creerCompte('JOUEUR');
    void agent;
    assert.equal((await journal('CONNEXION_ECHOUEE')).length, 1);
    void MOT_DE_PASSE;
  });
});
