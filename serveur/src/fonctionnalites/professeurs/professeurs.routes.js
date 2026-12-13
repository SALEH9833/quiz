import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from '../../config.js';
import { exigerRole } from '../../middlewares/droits.js';
import { NOM_COOKIE, cookieSession, creerJeton, exigerConnexion } from '../../middlewares/authentification.js';
import * as service from './professeurs.service.js';

export const routesProfesseurs = Router();

// Une demande de compte professeur : 10 par heure et par adresse IP suffisent
const limiteDemandes = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop de demandes depuis cette connexion, réessayez dans une heure' },
});

routesProfesseurs.post('/professeurs/demandes', limiteDemandes, async (req, res) => {
  const { utilisateur, demande, nouveauCompte } = await service.deposer(req.utilisateur, req.body ?? {});
  // Un nouveau compte est connecté tout de suite, comme après une inscription
  if (nouveauCompte) res.cookie(NOM_COOKIE, creerJeton(utilisateur.id), cookieSession());
  res.status(201).json({ utilisateur, demande });
});

routesProfesseurs.get('/professeurs/demandes/moi', exigerConnexion, async (req, res) => {
  res.json(await service.maDemande(req.utilisateur));
});

const admin = Router();
admin.use(exigerRole('ADMIN'));
admin.get('/', async (req, res) => {
  res.json(await service.lister(req.query));
});
admin.patch('/:id', async (req, res) => {
  res.json(await service.decider(req.utilisateur, req.params.id, req.body ?? {}));
});
routesProfesseurs.use('/admin/demandes-professeur', admin);
