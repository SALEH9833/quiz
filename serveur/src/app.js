import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { routesQuiz } from './fonctionnalites/quiz/quiz.routes.js';
import { routeIntrouvable, gestionnaireErreurs } from './middlewares/erreurs.js';

export const app = express();

app.disable('x-powered-by');                  // ne pas annoncer « Express » aux attaquants
app.use(helmet());                            // en-têtes de sécurité
app.use(express.json({ limit: '100kb' }));    // refuse les corps de requête trop gros
app.use(cookieParser());

const api = express.Router();
api.use(routesQuiz);
app.use('/api/v1', api);                      // l'API versionnée

app.use(routeIntrouvable);                    // 404 pour tout le reste
app.use(gestionnaireErreurs);                 // toujours en dernier