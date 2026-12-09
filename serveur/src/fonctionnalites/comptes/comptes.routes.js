import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../../config.js';
import * as service from './comptes.service.js';
import { NOM_COOKIE, exigerConnexion } from '../../middlewares/authentification.js';

export const routesComptes = Router();

const limiteEssais = rateLimit({
  windowMs: 15 * 60 * 1000,     // 15 minutes
  limit: 10,                     // 10 essais au maximum par adresse IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,      // les tests automatiques font plus de 10 inscriptions d'affilée
  message: { erreur: 'Trop de tentatives, réessayez dans 15 minutes' },
});

const cookieBase = {
  httpOnly: true,              // invisible pour JavaScript : protège contre le vol par XSS
  sameSite: 'strict',          // jamais envoyé depuis un autre site : protège contre le CSRF
  secure: config.production,   // HTTPS obligatoire en production
  path: '/',
};
const cookieSession = { ...cookieBase, maxAge: 24 * 60 * 60 * 1000 };

routesComptes.post('/comptes/inscription', limiteEssais, async (req, res) => {
  const utilisateur = await service.inscrire(req.body ?? {});
  res.cookie(NOM_COOKIE, service.creerJeton(utilisateur), cookieSession);
  res.status(201).json(utilisateur);
});

routesComptes.post('/comptes/connexion', limiteEssais, async (req, res) => {
  const utilisateur = await service.connecter(req.body ?? {});
  res.cookie(NOM_COOKIE, service.creerJeton(utilisateur), cookieSession);
  res.json(utilisateur);
});

routesComptes.post('/comptes/mot-de-passe-oublie', limiteEssais, async (req, res) => {
  await service.motDePasseOublie(req.body ?? {});
  res.status(204).end();
});

routesComptes.post('/comptes/reinitialiser', limiteEssais, async (req, res) => {
  await service.reinitialiser(req.body ?? {});
  res.clearCookie(NOM_COOKIE, cookieBase);    // on se reconnecte avec le nouveau mot de passe
  res.status(204).end();
});

routesComptes.post('/comptes/deconnexion', exigerConnexion, (req, res) => {
  res.clearCookie(NOM_COOKIE, cookieBase);
  res.status(204).end();
});

routesComptes.get('/comptes/moi', (req, res) => {
  res.json(req.utilisateur);            // null si invité
});

routesComptes.patch('/comptes/moi', exigerConnexion, limiteEssais, async (req, res) => {
  res.json(await service.modifierProfil(req.utilisateur, req.body ?? {}));
});

routesComptes.get('/comptes/moi/parties', exigerConnexion, async (req, res) => {
  res.json(await service.historique(req.utilisateur));
});
