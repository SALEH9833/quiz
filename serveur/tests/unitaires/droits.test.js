import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { exigerRole } from '../../src/middlewares/droits.js';
import { ErreurApi } from '../../src/middlewares/erreurs.js';

// Appelle le middleware comme le ferait Express, et dit ce qui s'est passé
function appeler(middleware, utilisateur) {
  let suivant = false;
  try {
    middleware({ utilisateur }, {}, () => { suivant = true; });
    return { suivant };
  } catch (err) {
    return { suivant, err };
  }
}

describe('exigerRole', () => {
  it('401 pour un invité', () => {
    const { suivant, err } = appeler(exigerRole('ADMIN'), null);
    assert.equal(suivant, false);
    assert.ok(err instanceof ErreurApi);
    assert.equal(err.statut, 401);
  });

  it('403 pour un rôle non autorisé', () => {
    const { err } = appeler(exigerRole('CREATEUR', 'ADMIN'), { role: 'JOUEUR' });
    assert.equal(err.statut, 403);
  });

  it('laisse passer un rôle autorisé', () => {
    assert.deepEqual(appeler(exigerRole('CREATEUR', 'ADMIN'), { role: 'ADMIN' }), { suivant: true });
  });
});
