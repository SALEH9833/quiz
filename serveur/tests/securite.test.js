import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, fermerConnexions } from './aide/api.js';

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
