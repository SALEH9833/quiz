import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { API, invite, creerCompte, viderBase, fermerConnexions } from './aide/api.js';

before(viderBase);
after(fermerConnexions);

describe('En-têtes de sécurité', () => {
  it('autorise seulement Cloudflare Web Analytics comme script externe', async () => {
    const res = await invite().get(`${API}/categories`).expect(200);
    const csp = res.headers['content-security-policy'];
    assert.match(csp, /script-src 'self' https:\/\/static\.cloudflareinsights\.com/);
    assert.match(csp, /connect-src 'self' https:\/\/cloudflareinsights\.com/);
    assert.match(csp, /default-src 'self'/);
  });
});

describe('Annonces désactivées (pas de ADSENSE_CLIENT)', () => {
  it('pas d’ads.txt, et aucune régie dans la politique de sécurité', async () => {
    await invite().get('/ads.txt').expect(404);
    const res = await invite().get(`${API}/categories`).expect(200);
    assert.ok(!res.headers['content-security-policy'].includes('googlesyndication'));
  });
});

describe('Jetons : chaque sorte a son audience', () => {
  let id;
  before(async () => {
    ({ utilisateur: { id } } = await creerCompte());
  });
  const moiAvec = (jeton) => invite().get(`${API}/comptes/moi`).set('Cookie', `session=${jeton}`).expect(200);
  const signer = (options) => jwt.sign({ sub: id }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '5m', ...options });

  it('un vrai jeton de session connecte', async () => {
    const res = await moiAvec(signer({ audience: 'quiz-session' }));
    assert.equal(res.body?.id, id);
  });

  it('un jeton sans audience ne vaut pas comme session', async () => {
    const res = await moiAvec(signer({}));
    assert.equal(res.body, null);
  });

  it('un jeton d\'une autre sorte (partie) ne vaut pas comme session', async () => {
    const res = await moiAvec(signer({ audience: 'partie' }));
    assert.equal(res.body, null);
  });
});

describe('Corps de requête trop gros (correction du pentest)', () => {
  it('413 au lieu de 500', async () => {
    const res = await invite().post(`${API}/comptes/connexion`).set('Content-Type', 'application/json')
      .send(`{"email":"${'a'.repeat(200_000)}"}`).expect(413);
    assert.equal(res.body.erreur, 'Requête trop volumineuse');
  });
});
