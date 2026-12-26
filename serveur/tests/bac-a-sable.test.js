// Le bac à sable des terminaux : sa politique de sécurité n'ouvre que le strict nécessaire
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { BAC_A_SABLE } from '../src/app.js';
import { fermerConnexions } from './aide/api.js';

it('bac à sable : rien par défaut, scripts d’ici et de jsdelivr, connexions vers jsdelivr seulement, encadré par le site seul', async () => {
  const regles = Object.fromEntries(BAC_A_SABLE.split(';').map((r) => r.trim().split(/\s+/)).map(([nom, ...v]) => [nom, v]));
  assert.deepEqual(regles['default-src'], ["'none'"]);
  assert.deepEqual(regles['connect-src'], ['https://cdn.jsdelivr.net']);
  assert.deepEqual(regles['frame-ancestors'], ["'self'"]);
  assert.deepEqual(regles['worker-src'], ['blob:']);
  assert.ok(!regles['script-src'].includes('*') && !regles['script-src'].includes('https:'));
  assert.equal(regles['img-src'], undefined);           // pas d'image : pas de fuite par une image
  await fermerConnexions();
});
