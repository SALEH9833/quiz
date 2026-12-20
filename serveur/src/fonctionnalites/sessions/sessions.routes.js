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
hote.patch('/:id', async (req, res) => {
  res.json(await service.modifier(req.utilisateur, req.params.id, req.body ?? {}));
});
hote.post('/:id/pause', async (req, res) => {
  await service.pause(req.utilisateur, req.params.id, true);
  res.status(204).end();
});
hote.post('/:id/reprendre', async (req, res) => {
  await service.pause(req.utilisateur, req.params.id, false);
  res.status(204).end();
});
hote.post('/:id/participants/:participantId/retour', async (req, res) => {
  await service.deciderRetour(req.utilisateur, req.params.id, req.params.participantId, req.body ?? {});
  res.status(204).end();
});
hote.post('/:id/participants/:participantId/acces', async (req, res) => {
  await service.deciderAcces(req.utilisateur, req.params.id, req.params.participantId, req.body ?? {});
  res.status(204).end();
});
hote.post('/:id/participants/:participantId/reprise', async (req, res) => {
  await service.autoriserReprise(req.utilisateur, req.params.id, req.params.participantId);
  res.status(204).end();
});
hote.put('/:id/echeance', async (req, res) => {
  res.json(await service.changerEcheance(req.utilisateur, req.params.id, req.body ?? {}));
});
hote.put('/:id/participants/:participantId/echeance', async (req, res) => {
  res.json(await service.changerEcheanceEleve(req.utilisateur, req.params.id, req.params.participantId, req.body ?? {}));
});
hote.post('/:id/lancer', async (req, res) => {
  await service.lancerTest(req.utilisateur, req.params.id);
  res.status(204).end();
});
hote.delete('/:id/participants/:participantId', async (req, res) => {
  await service.retirerParticipant(req.utilisateur, req.params.id, req.params.participantId);
  res.status(204).end();
});
hote.post('/:id/suivante', async (req, res) => {
  await service.suivante(req.utilisateur, req.params.id, { sauterClassement: req.body?.sauterClassement });
  res.status(204).end();
});
hote.post('/:id/temps', async (req, res) => {
  res.json(await service.ajouterTemps(req.utilisateur, req.params.id, req.body ?? {}));
});
hote.post('/:id/fermer', async (req, res) => {
  await service.fermer(req.utilisateur, req.params.id);
  res.status(204).end();
});

routesSessions.use('/createur/sessions', hote);
