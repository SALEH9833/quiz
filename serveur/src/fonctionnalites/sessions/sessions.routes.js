import { Router } from 'express';
import { exigerRole } from '../../middlewares/droits.js';
import * as service from './sessions.service.js';

// Le côté professeur des sessions en direct (le côté participant est dans « parties »)
export const routesSessions = Router();
const hote = Router();
hote.use(exigerRole('CREATEUR', 'ADMIN'));

hote.get('/', async (req, res) => {
  res.json(await service.lister(req.utilisateur));
});
hote.post('/', async (req, res) => {
  res.status(201).json(await service.lancer(req.utilisateur, req.body ?? {}));
});
// L'historique : effacer toutes les sessions terminées, ou une seule
hote.delete('/', async (req, res) => {
  res.json(await service.viderHistorique(req.utilisateur));
});
hote.delete('/:id', async (req, res) => {
  await service.supprimer(req.utilisateur, req.params.id);
  res.status(204).end();
});
hote.get('/:id', async (req, res) => {
  res.json(await service.obtenir(req.utilisateur, req.params.id));
});
hote.post('/:id/lancer', async (req, res) => {
  await service.lancerTest(req.utilisateur, req.params.id);
  res.status(204).end();
});
hote.delete('/:id/participants/:participantId', async (req, res) => {
  await service.retirerParticipant(req.utilisateur, req.params.id, req.params.participantId);
  res.status(204).end();
});
hote.post('/:id/fermer', async (req, res) => {
  await service.fermer(req.utilisateur, req.params.id);
  res.status(204).end();
});

routesSessions.use('/createur/sessions', hote);
