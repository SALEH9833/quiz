import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { config } from '../src/config.js';
import { clePersonne } from '../src/securite/cleLimite.js';

const signer = (contenu, audience) => jwt.sign(contenu, config.jwtSecret, { algorithm: 'HS256', audience, expiresIn: '1h' });

describe('Limite générale de l’API : compter par personne, pas par Wi-Fi', () => {
  it('élève d’une session, compte, partie d’invité : chacun sa clé, même derrière la même adresse IP', () => {
    const ip = '203.0.113.7';
    const a = clePersonne({ ip, cookies: { participant: signer({ pid: 'a1' }, 'participant') } });
    const b = clePersonne({ ip, cookies: { participant: signer({ pid: 'b2' }, 'participant') } });
    assert.deepEqual([a, b], ['p:a1', 'p:b2']);
    assert.equal(clePersonne({ ip, cookies: { session: signer({ sub: 'u9' }, 'quiz-session') } }), 'u:u9');
    assert.equal(clePersonne({ ip, cookies: { partie: signer({ pid: 'g3' }, 'partie') } }), 'g:g3');
  });

  it('jeton faux, d’une autre audience ou absent : on compte par adresse IP', () => {
    const ip = '203.0.113.7';
    assert.match(clePersonne({ ip, cookies: {} }), /^ip:/);
    assert.match(clePersonne({ ip, cookies: { participant: 'nimporte.quoi.ici' } }), /^ip:/);
    assert.match(clePersonne({ ip, cookies: { participant: signer({ pid: 'x' }, 'quiz-session') } }), /^ip:/);
    const faux = jwt.sign({ pid: 'x' }, 'pas-le-bon-secret', { algorithm: 'HS256', audience: 'participant' });
    assert.match(clePersonne({ ip, cookies: { participant: faux } }), /^ip:/);
  });
});
