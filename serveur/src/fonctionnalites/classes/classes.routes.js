import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { config } from '../../config.js';
import { exigerRole } from '../../middlewares/droits.js';
import * as service from './classes.service.js';

// Les classes : le professeur regroupe ses élèves ; l'élève rejoint avec un code
export const routesClasses = Router();

const prof = Router();
prof.use(exigerRole('CREATEUR', 'ADMIN'));
prof.get('/', async (req, res) => {
  res.json(await service.lister(req.utilisateur));
});
prof.post('/', async (req, res) => {
  res.status(201).json(await service.creer(req.utilisateur, req.body ?? {}));
});
prof.get('/:id', async (req, res) => {
  res.json(await service.obtenir(req.utilisateur, req.params.id));
});
prof.patch('/:id', async (req, res) => {
  await service.renommer(req.utilisateur, req.params.id, req.body ?? {});
  res.status(204).end();
});
prof.delete('/:id', async (req, res) => {
  await service.supprimer(req.utilisateur, req.params.id);
  res.status(204).end();
});
prof.post('/:id/code', async (req, res) => {
  res.json(await service.nouveauCodeInvitation(req.utilisateur, req.params.id));
});
prof.delete('/:id/code', async (req, res) => {
  await service.fermerInvitation(req.utilisateur, req.params.id);
  res.status(204).end();
});
prof.post('/:id/eleves/import', async (req, res) => {
  res.json(await service.importer(req.utilisateur, req.params.id, req.body ?? {}));
});
prof.post('/:id/eleves/:eleveId/activation', async (req, res) => {
  await service.renvoyerActivation(req.utilisateur, req.params.id, req.params.eleveId);
  res.status(204).end();
});
prof.get('/:id/notes', async (req, res) => {
  res.json(await service.notes(req.utilisateur, req.params.id));
});
prof.delete('/:id/eleves/:eleveId', async (req, res) => {
  await service.retirer(req.utilisateur, req.params.id, req.params.eleveId);
  res.status(204).end();
});
routesClasses.use('/createur/classes', prof);

// L'élève : deviner un code, c'est 31^8 possibilités, et 20 essais ratés par quart d'heure au plus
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
routesClasses.get('/classes/invitation/:code', limiteCodes, async (req, res) => {
  res.json(await service.infosInvitation(req.params.code));
});
routesClasses.post('/classes/invitation/:code', exigerRole('JOUEUR', 'CREATEUR', 'ADMIN'), limiteCodes, async (req, res) => {
  res.json(await service.rejoindre(req.utilisateur, req.params.code));
});
routesClasses.get('/mes-classes', exigerRole('JOUEUR', 'CREATEUR', 'ADMIN'), async (req, res) => {
  res.json(await service.mesClasses(req.utilisateur));
});
routesClasses.get('/mes-devoirs', exigerRole('JOUEUR', 'CREATEUR', 'ADMIN'), async (req, res) => {
  res.json(await service.mesDevoirs(req.utilisateur));
});
routesClasses.delete('/mes-classes/:id', exigerRole('JOUEUR', 'CREATEUR', 'ADMIN'), async (req, res) => {
  await service.quitter(req.utilisateur, req.params.id);
  res.status(204).end();
});
