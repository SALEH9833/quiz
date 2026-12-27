import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { config } from '../../config.js';
import { limiteConnexionsParIp } from '../../middlewares/limites.js';
import * as service from './comptes.service.js';
import { NOM_COOKIE, cookieBase, cookieSession, exigerConnexion } from '../../middlewares/authentification.js';

export const routesComptes = Router();

const limiteEssais = rateLimit({
  windowMs: 15 * 60 * 1000,     // 15 minutes
  limit: 10,                     // 10 essais au maximum par adresse IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,      // les tests automatiques font plus de 10 inscriptions d'affilée
  message: { erreur: 'Trop de tentatives, réessayez dans 15 minutes' },
});

// Connexion : seuls les ÉCHECS comptent, par adresse ET par e-mail. Toute une classe peut se connecter
// depuis le Wi-Fi de l'école (une seule adresse IP) sans se bloquer ; deviner un mot de passe reste limité.
const limiteConnexion = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 254)}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop de tentatives, réessayez dans 15 minutes' },
});
// Inscription : une classe entière peut créer ses comptes en même temps
const limiteInscription = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop d’inscriptions depuis cette connexion, réessayez dans une heure' },
});

// Le cookie de session (options partagées avec le renouvellement à chaque requête)

routesComptes.post('/comptes/inscription', limiteInscription, async (req, res) => {
  const utilisateur = await service.inscrire(req.body ?? {});
  res.cookie(NOM_COOKIE, service.creerJeton(utilisateur), cookieSession());
  res.status(201).json(utilisateur);
});

routesComptes.post('/comptes/connexion', limiteConnexionsParIp, limiteConnexion, async (req, res) => {
  const utilisateur = await service.connecter(req.body ?? {});
  if (utilisateur.deuxFacteurs) return res.json(utilisateur);      // il faut encore le code : pas de session
  res.cookie(NOM_COOKIE, service.creerJeton(utilisateur), cookieSession());
  res.json(utilisateur);
});

// Double authentification : 5 codes faux par quart d'heure et par adresse, au plus
const limiteCodes = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop de codes faux, réessayez dans 15 minutes' },
});

routesComptes.post('/comptes/connexion/code', limiteConnexionsParIp, limiteCodes, async (req, res) => {
  const utilisateur = await service.connecterAvecCode(req.body ?? {});
  res.cookie(NOM_COOKIE, service.creerJeton(utilisateur), cookieSession());
  res.json(utilisateur);
});

routesComptes.post('/comptes/moi/deux-facteurs/preparer', exigerConnexion, async (req, res) => {
  res.json(await service.preparerDeuxFacteurs(req.utilisateur));
});
routesComptes.post('/comptes/moi/deux-facteurs/activer', exigerConnexion, limiteCodes, async (req, res) => {
  res.json(await service.activerDeuxFacteurs(req.utilisateur, req.body ?? {}));
});
routesComptes.post('/comptes/moi/deux-facteurs/desactiver', exigerConnexion, limiteCodes, async (req, res) => {
  await service.desactiverDeuxFacteurs(req.utilisateur, req.body ?? {});
  res.status(204).end();
});
routesComptes.post('/comptes/moi/deux-facteurs/codes-secours', exigerConnexion, limiteCodes, async (req, res) => {
  res.json(await service.nouveauxCodesSecours(req.utilisateur, req.body ?? {}));
});

routesComptes.post('/comptes/mot-de-passe-oublie', limiteEssais, async (req, res) => {
  await service.motDePasseOublie(req.body ?? {}, req.get('x-langue') ? req.langue : undefined);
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
