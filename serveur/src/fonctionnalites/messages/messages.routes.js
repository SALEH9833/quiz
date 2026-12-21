import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from '../../config.js';
import { exigerRole } from '../../middlewares/droits.js';
import * as service from './messages.service.js';

// La messagerie (élève ↔ professeur, professeur ↔ administration) et les avis aux classes
export const routesMessages = Router();
const connecte = exigerRole('JOUEUR', 'CREATEUR', 'ADMIN');

// Pas de rafale : 30 messages par 10 minutes et par compte
const limiteMessages = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.utilisateur.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop de messages envoyés, réessayez dans quelques minutes' },
});

routesMessages.get('/messages', connecte, async (req, res) => {
  res.json(await service.conversations(req.utilisateur));
});
routesMessages.get('/messages/contacts', connecte, async (req, res) => {
  res.json(await service.contacts(req.utilisateur));
});
// Chercher quelqu'un à qui écrire (par son pseudo)
routesMessages.get('/messages/recherche', connecte, async (req, res) => {
  res.json(await service.rechercher(req.utilisateur, req.query.q));
});
// Bloquer ou débloquer quelqu'un
routesMessages.put('/messages/:id/blocage', connecte, async (req, res) => {
  res.json(await service.bloquer(req.utilisateur, req.params.id, true));
});
routesMessages.delete('/messages/:id/blocage', connecte, async (req, res) => {
  res.json(await service.bloquer(req.utilisateur, req.params.id, false));
});
routesMessages.get('/messages/compteurs', connecte, async (req, res) => {
  res.json(await service.compteurs(req.utilisateur));
});
routesMessages.get('/messages/:id', connecte, async (req, res) => {
  res.json(await service.fil(req.utilisateur, req.params.id));
});
routesMessages.post('/messages/:id', connecte, limiteMessages, async (req, res) => {
  res.status(201).json(await service.envoyer(req.utilisateur, req.params.id, req.body ?? {}));
});

routesMessages.get('/mes-avis', connecte, async (req, res) => {
  res.json(await service.mesAvis(req.utilisateur));
});

const prof = exigerRole('CREATEUR', 'ADMIN');
routesMessages.get('/createur/classes/:id/avis', prof, async (req, res) => {
  res.json(await service.avisDeLaClasse(req.utilisateur, req.params.id));
});
routesMessages.post('/createur/classes/:id/avis', prof, async (req, res) => {
  res.status(201).json(await service.publierAvis(req.utilisateur, req.params.id, req.body ?? {}));
});
routesMessages.delete('/createur/classes/:id/avis/:avisId', prof, async (req, res) => {
  await service.supprimerAvis(req.utilisateur, req.params.id, req.params.avisId);
  res.status(204).end();
});
