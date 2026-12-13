import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { limiteEchecs, options } from '../../src/middlewares/limites.js';

// Une mini application : /code/123456 répond 200 pour le bon code, 404 sinon
function application(regle) {
  const app = express();
  app.get('/code/:code', limiteEchecs({ ...regle, skip: () => false }), (req, res) => {
    res.status(req.params.code === '123456' ? 200 : 404).json({});
  });
  return app;
}

describe('Limite des échecs par adresse IP (corrections du pentest)', () => {
  it('codes de session : 30 mauvais codes, puis 429 même pour le bon code', async () => {
    const agent = request(application(options.codesSession));
    for (let i = 0; i < 30; i += 1) await agent.get(`/code/${100000 + i}`).expect(404);
    await agent.get('/code/999999').expect(429);
    await agent.get('/code/123456').expect(429);
  });

  it('une classe qui tape le bon code n’est jamais freinée', async () => {
    const agent = request(application(options.codesSession));
    for (let i = 0; i < 100; i += 1) await agent.get('/code/123456').expect(200);
  });

  it('connexion : 50 échecs depuis une adresse (password spraying), puis 429', async () => {
    const app = express();
    app.post('/connexion', limiteEchecs({ ...options.connexionsParIp, skip: () => false }), (req, res) => res.status(401).json({}));
    const agent = request(app);
    for (let i = 0; i < 50; i += 1) await agent.post('/connexion').expect(401);
    await agent.post('/connexion').expect(429);
  });
});
