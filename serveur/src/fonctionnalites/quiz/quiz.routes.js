import { Router } from 'express';
import * as service from './quiz.service.js';

export const routesQuiz = Router();

routesQuiz.get('/categories', async (req, res) => {
  res.json(await service.listerCategories());
});