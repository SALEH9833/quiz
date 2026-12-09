import { Router } from 'express';
import { exigerRole } from '../../middlewares/droits.js';
import * as service from './admin.service.js';

export const routesAdmin = Router();

const admin = Router();
admin.use(exigerRole('ADMIN'));          // tout /admin : ADMIN uniquement

admin.get('/quiz', async (req, res) => {
  res.json(await service.listerQuiz(req.query.statut));
});
admin.get('/quiz/:id', async (req, res) => {
  res.json(await service.obtenirQuiz(req.params.id));
});
admin.patch('/quiz/:id', async (req, res) => {
  res.json(await service.deciderQuiz(req.utilisateur, req.params.id, req.body ?? {}));
});

routesAdmin.use('/admin', admin);