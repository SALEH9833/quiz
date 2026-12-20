import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { limiteCodesSession } from '../../middlewares/limites.js';
import { config } from '../../config.js';
import * as service from './parties.service.js';
import { exigerRole } from '../../middlewares/droits.js';
import { ouvrirDevoir } from '../classes/classes.service.js';

export const routesParties = Router();

// Le cookie « partie » prouve qu'un INVITÉ est bien celui qui a lancé la partie
const COOKIE_PARTIE = 'partie';
const AUDIENCE = 'partie';      // un jeton de session ne peut pas servir de jeton de partie
const cookiePartie = {
  httpOnly: true,
  sameSite: 'strict',
  secure: config.production,
  path: '/api/v1',              // les parties, et les sessions (reprendre un test commencé)
  maxAge: 2 * 60 * 60 * 1000,   // 2 heures
};

function lireClePartie(req) {
  const jeton = req.cookies?.[COOKIE_PARTIE];
  if (!jeton) return null;
  try {
    return jwt.verify(jeton, config.jwtSecret, { algorithms: ['HS256'], audience: AUDIENCE }).pid;
  } catch {
    return null;
  }
}

const limiteParties = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop de parties lancées, réessayez dans quelques minutes' },
});

// Rejoindre une session : toute une classe arrive en même temps, souvent derrière la MÊME adresse IP
// (le Wi-Fi de l'école). On compte donc par adresse ET par session, avec une marge large.
const limiteSalle = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 200,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${req.params.code}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop d’entrées dans cette session, réessayez dans quelques minutes' },
});

// Le professeur essaie son propre quiz : la partie est liée à ce navigateur, comme celle d'un invité
routesParties.post('/parties/essai', limiteParties, exigerRole('CREATEUR', 'ADMIN'), async (req, res) => {
  const partie = await service.essayer(req.utilisateur, req.body ?? {});
  const cle = jwt.sign({ pid: partie.partieId }, config.jwtSecret, {
    algorithm: 'HS256', audience: AUDIENCE, expiresIn: '2h',
  });
  res.cookie(COOKIE_PARTIE, cle, cookiePartie);
  res.status(201).json(partie);
});

routesParties.post('/parties', limiteParties, async (req, res) => {
  const partie = await service.demarrer(req.utilisateur, req.body ?? {});
  const cle = jwt.sign({ pid: partie.partieId }, config.jwtSecret, {
    algorithm: 'HS256', audience: AUDIENCE, expiresIn: '2h',
  });
  res.cookie(COOKIE_PARTIE, cle, cookiePartie);
  res.status(201).json(partie);
});

// Examen : même cookie « partie » que pour un quiz, c'est lui qui prouve le navigateur de l'élève
routesParties.post('/parties/examen', limiteParties, async (req, res) => {
  const partie = await service.demarrerExamen(req.utilisateur, lireClePartie(req), req.body ?? {});
  const cle = jwt.sign({ pid: partie.partieId }, config.jwtSecret, {
    algorithm: 'HS256', audience: AUDIENCE, expiresIn: '2h',
  });
  res.cookie(COOKIE_PARTIE, cle, cookiePartie);
  res.status(201).json(partie);
});

routesParties.post('/parties/:id/incidents', async (req, res) => {
  res.json(await service.signalerIncident(req.utilisateur, lireClePartie(req), req.params.id, req.body ?? {}));
});

// ---------- Sessions en direct : on les rejoint sans compte ----------
// Le cookie « participant » prouve qu'on est bien celui qui a rejoint (comme le cookie « partie » pour une partie)
const COOKIE_PARTICIPANT = 'participant';
const AUDIENCE_PARTICIPANT = 'participant';
const cookieParticipant = { ...cookiePartie, maxAge: 6 * 60 * 60 * 1000 };

function lireParticipant(req) {
  const jeton = req.cookies?.[COOKIE_PARTICIPANT];
  if (!jeton) return null;
  try {
    return jwt.verify(jeton, config.jwtSecret, { algorithms: ['HS256'], audience: AUDIENCE_PARTICIPANT }).pid;
  } catch {
    return null;
  }
}

routesParties.get('/sessions/participant', async (req, res) => {
  res.json(await service.etatParticipant(lireParticipant(req)));
});
// Signe de vie pendant le test : « je suis là », et le temps restant (le professeur a pu en ajouter)
routesParties.get('/sessions/participant/direct', async (req, res) => {
  res.json(await service.etatDirect(lireParticipant(req)));
});
routesParties.get('/sessions/participant/pouls', async (req, res) => {
  res.json(await service.pouls(lireParticipant(req)));
});
routesParties.post('/sessions/participant/retour', async (req, res) => {
  await service.demanderRetour(lireParticipant(req));
  res.status(204).end();
});
routesParties.patch('/sessions/participant', async (req, res) => {
  await service.changerAvatar(lireParticipant(req), req.body ?? {});
  res.status(204).end();
});
routesParties.post('/sessions/participant/reaction', async (req, res) => {
  await service.reagir(lireParticipant(req), req.body ?? {});
  res.status(204).end();
});
routesParties.post('/sessions/participant/commencer', async (req, res) => {
  const partie = await service.commencerSession(req.utilisateur, lireParticipant(req), lireClePartie(req));
  const cle = jwt.sign({ pid: partie.partieId }, config.jwtSecret, { algorithm: 'HS256', audience: AUDIENCE, expiresIn: '2h' });
  res.cookie(COOKIE_PARTIE, cle, cookiePartie);
  res.status(partie.reprise ? 200 : 201).json(partie);
});
routesParties.get('/sessions/:code', limiteCodesSession, async (req, res) => {
  res.json(await service.infosSession(req.params.code));
});
// Un devoir de classe : l'élève connecté y entre sous son nom, depuis « Mes devoirs » (sans taper de code)
routesParties.post('/mes-devoirs/:id/ouvrir', exigerRole('JOUEUR', 'CREATEUR', 'ADMIN'), async (req, res) => {
  const p = await ouvrirDevoir(req.utilisateur, req.params.id, service.typeAppareil(req.get('user-agent'), req.body?.appareil));
  const cle = jwt.sign({ pid: p.participantId }, config.jwtSecret, { algorithm: 'HS256', audience: AUDIENCE_PARTICIPANT, expiresIn: '6h' });
  res.cookie(COOKIE_PARTICIPANT, cle, cookieParticipant);
  res.json(p);
});

routesParties.post('/sessions/:code/participants', limiteCodesSession, limiteSalle, async (req, res) => {
  const p = await service.rejoindreSession({ ...(req.body ?? {}), code: req.params.code }, req.get('user-agent'), lireParticipant(req));
  const cle = jwt.sign({ pid: p.participantId }, config.jwtSecret, { algorithm: 'HS256', audience: AUDIENCE_PARTICIPANT, expiresIn: '6h' });
  res.cookie(COOKIE_PARTICIPANT, cle, cookieParticipant);
  res.status(201).json(p);
});

routesParties.get('/parties/:id', async (req, res) => {
  res.json(await service.etat(req.utilisateur, lireClePartie(req), req.params.id));
});

routesParties.post('/parties/:id/reponses', async (req, res) => {
  res.json(await service.repondre(req.utilisateur, lireClePartie(req), req.params.id, req.body ?? {}));
});

routesParties.get('/parties/:id/resultat', async (req, res) => {
  res.json(await service.resultat(req.utilisateur, lireClePartie(req), req.params.id));
});

routesParties.get('/partages/:jeton', async (req, res) => {
  res.json(await service.partage(req.params.jeton));
});

routesParties.get('/quiz/:id/classement', async (req, res) => {
  res.json(await service.classement(req.params.id));
});
routesParties.get('/classement', async (req, res) => {
  res.json(await service.classementGeneral());
});
