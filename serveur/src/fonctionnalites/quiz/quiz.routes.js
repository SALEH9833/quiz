import { Router } from 'express';
import { exigerRole } from '../../middlewares/droits.js';
import * as service from './quiz.service.js';

export const routesQuiz = Router();

routesQuiz.get('/categories', async (req, res) => {
  res.json(await service.listerCategories());
});
routesQuiz.get('/quiz', async (req, res) => {
  res.json(await service.listerQuizPublics(req.query));
});
routesQuiz.get('/quiz/:id', async (req, res) => {
  res.json(await service.obtenirQuizPublic(req.params.id));
});
// Espace créateur : chaque route /createur/… exige le rôle CREATEUR ou ADMIN
const createur = Router();
createur.use(exigerRole('CREATEUR', 'ADMIN'));

createur.get('/categories', async (req, res) => {
  res.json(await service.listerCategoriesEspace(req.utilisateur));
});
createur.post('/categories', async (req, res) => {
  res.status(201).json(await service.creerCategorie(req.utilisateur, req.body ?? {}));
});
createur.patch('/categories/:id', async (req, res) => {
  res.json(await service.renommerCategorie(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.delete('/categories/:id', async (req, res) => {
  res.json(await service.supprimerCategorie(req.utilisateur, req.params.id));
});
createur.get('/parties', async (req, res) => {
  res.json(await service.mesParties(req.utilisateur, req.query));
});
createur.get('/quiz', async (req, res) => {
  res.json(await service.listerMesQuiz(req.utilisateur));
});
createur.post('/quiz', async (req, res) => {
  res.status(201).json(await service.creerQuiz(req.utilisateur, req.body ?? {}));
});
createur.get('/quiz/:id', async (req, res) => {
  res.json(await service.obtenirMonQuiz(req.utilisateur, req.params.id));
});
createur.patch('/quiz/:id', async (req, res) => {
  res.json(await service.modifierQuiz(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.delete('/quiz/:id', async (req, res) => {
  await service.supprimerQuiz(req.utilisateur, req.params.id);
  res.status(204).end();
});
createur.post('/quiz/:id/questions', async (req, res) => {
  res.status(201).json(await service.ajouterQuestion(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.post('/quiz/:id/questions/import', async (req, res) => {
  res.status(201).json(await service.importerQuestions(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.patch('/questions/:id', async (req, res) => {
  res.json(await service.modifierQuestion(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.put('/questions/:id/temps', async (req, res) => {
  res.json(await service.modifierTemps(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.put('/questions/:id/bareme', async (req, res) => {
  res.json(await service.modifierBareme(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.put('/quiz/:id/questions/reglage', async (req, res) => {
  res.json(await service.reglerToutesLesQuestions(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.put('/quiz/:id/ordre', async (req, res) => {
  res.json(await service.ordonnerQuestions(req.utilisateur, req.params.id, req.body ?? {}));
});
createur.get('/quiz/:id/parties', async (req, res) => {
  res.json(await service.rapport(req.utilisateur, req.params.id, req.query));
});
createur.get('/quiz/:id/statistiques', async (req, res) => {
  res.json(await service.statistiques(req.utilisateur, req.params.id));
});
createur.delete('/questions/:id', async (req, res) => {
  await service.supprimerQuestion(req.utilisateur, req.params.id);
  res.status(204).end();
});
createur.post('/quiz/:id/publier', async (req, res) => {
  res.json(await service.publier(req.utilisateur, req.params.id));
});
createur.get('/quiz/:id/verification', async (req, res) => {
  res.json(await service.verifier(req.utilisateur, req.params.id));
});
// Ancienne adresse (« soumettre à validation ») : elle publie aussi, après la même vérification
createur.post('/quiz/:id/soumettre', async (req, res) => {
  res.json(await service.publier(req.utilisateur, req.params.id));
});

routesQuiz.use('/createur', createur);