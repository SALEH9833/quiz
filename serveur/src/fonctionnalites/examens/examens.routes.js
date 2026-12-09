import { Router } from 'express';
import { exigerRole } from '../../middlewares/droits.js';
import * as service from './examens.service.js';

export const routesExamens = Router();

// ---------- Le professeur (créateur ou admin) : ses examens seulement ----------
const prof = Router();
prof.use(exigerRole('CREATEUR', 'ADMIN'));

prof.get('/', async (req, res) => {
  res.json(await service.listerMesExamens(req.utilisateur));
});
prof.get('/:id', async (req, res) => {
  res.json(await service.obtenirExamen(req.utilisateur, req.params.id));
});
prof.post('/:id/eleves', async (req, res) => {
  res.status(201).json(await service.ajouterEleve(req.utilisateur, req.params.id, req.body ?? {}));
});
prof.delete('/:id/eleves/:eleveId', async (req, res) => {
  await service.retirerEleve(req.utilisateur, req.params.id, req.params.eleveId);
  res.status(204).end();
});
prof.post('/:id/eleves/:eleveId/tentative', async (req, res) => {
  res.json(await service.autoriserTentative(req.utilisateur, req.params.id, req.params.eleveId));
});
prof.post('/:id/ouvrir', async (req, res) => {
  res.json(await service.ouvrir(req.utilisateur, req.params.id));
});
prof.post('/:id/fermer', async (req, res) => {
  res.json(await service.fermer(req.utilisateur, req.params.id));
});
prof.post('/:id/incidents/vus', async (req, res) => {
  await service.marquerVus(req.utilisateur, req.params.id);
  res.status(204).end();
});
routesExamens.use('/createur/examens', prof);

// ---------- L'élève : les examens auxquels son professeur l'a inscrit ----------
const eleve = Router();
eleve.use(exigerRole('JOUEUR', 'CREATEUR', 'ADMIN'));
eleve.get('/', async (req, res) => {
  res.json(await service.mesExamens(req.utilisateur));
});
eleve.get('/:id', async (req, res) => {
  res.json(await service.monExamenEleve(req.utilisateur, req.params.id));
});
routesExamens.use('/examens', eleve);
