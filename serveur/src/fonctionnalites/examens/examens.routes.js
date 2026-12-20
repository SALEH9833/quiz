import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { config } from '../../config.js';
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
prof.post('/:id/classe', async (req, res) => {
  res.json(await service.ajouterClasse(req.utilisateur, req.params.id, req.body ?? {}));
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
prof.post('/:id/invitation', async (req, res) => {
  res.status(201).json(await service.creerInvitation(req.utilisateur, req.params.id, req.body ?? {}));
});
prof.delete('/:id/invitation', async (req, res) => {
  await service.desactiverInvitation(req.utilisateur, req.params.id);
  res.status(204).end();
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

// ---------- Invitations : voir l'examen (public), le rejoindre (connecté) ----------
// Deviner un code : 31^8 possibilités, et 20 essais ratés par quart d'heure au plus
const limiteCodes = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.utilisateur?.id ?? ipKeyGenerator(req.ip),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop de codes essayés, réessayez dans 15 minutes' },
});
routesExamens.get('/invitations/:code', limiteCodes, async (req, res) => {
  res.json(await service.infosInvitation(req.params.code));
});
routesExamens.post('/invitations/:code', exigerRole('JOUEUR', 'CREATEUR', 'ADMIN'), limiteCodes, async (req, res) => {
  res.json(await service.rejoindreParCode(req.utilisateur, req.params.code));
});
