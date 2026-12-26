import { Router } from 'express';
import { exigerRole } from '../../middlewares/droits.js';
import * as service from './admin.service.js';
import * as comptes from '../comptes/comptes.service.js';
import { rapport } from '../../securite/journal.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';

export const routesAdmin = Router();

const admin = Router();
admin.use(exigerRole('ADMIN'));          // tout /admin : ADMIN uniquement
// En production, l'administration exige la double authentification (BF-C34) : un mot de passe volé ne suffit pas
admin.use((req, res, next) => {
  if (config.admin2faObligatoire && !req.utilisateur.deux_facteurs_actif) {
    throw new ErreurApi(403, 'Pour protéger le site, activez la double authentification dans Mon compte avant d’utiliser l’administration', 'DEUX_FACTEURS_REQUIS');
  }
  next();
});

admin.get('/quiz', async (req, res) => {
  res.json(await service.listerQuiz(req.query.statut));
});
admin.get('/quiz/:id', async (req, res) => {
  res.json(await service.obtenirQuiz(req.params.id));
});
admin.patch('/quiz/:id', async (req, res) => {
  res.json(await service.deciderQuiz(req.utilisateur, req.params.id, req.body ?? {}));
});

admin.post('/categories', async (req, res) => {
  res.status(201).json(await service.creerCategorie(req.body ?? {}));
});
admin.delete('/categories/:id', async (req, res) => {
  await service.supprimerCategorie(req.params.id);
  res.status(204).end();
});

admin.post('/utilisateurs/:id/reinitialisation', async (req, res) => {
  res.status(201).json(await comptes.lienAdmin(req.params.id));
});
admin.post('/utilisateurs', async (req, res) => {
  res.status(201).json(await comptes.creerCompteParAdmin(req.utilisateur, req.body ?? {}));
});
admin.get('/utilisateurs', async (req, res) => {
  res.json(await service.listerUtilisateurs(req.query));
});
admin.patch('/utilisateurs/:id', async (req, res) => {
  res.json(await service.modifierUtilisateur(req.utilisateur, req.params.id, req.body ?? {}));
});
admin.delete('/utilisateurs/:id', async (req, res) => {
  await service.supprimerUtilisateur(req.utilisateur, req.params.id);
  res.status(204).end();
});

admin.get('/securite', async (req, res) => {
  res.json(await rapport({ type: req.query.type }));
});

admin.get('/tableau-de-bord', async (req, res) => {
  res.json(await service.tableauDeBord());
});

admin.get('/parties', async (req, res) => {
  res.json(await service.listerParties(req.query));
});
admin.patch('/parties/:id', async (req, res) => {
  res.json(await service.retirerPartie(req.params.id, req.body ?? {}));
});

routesAdmin.use('/admin', admin);