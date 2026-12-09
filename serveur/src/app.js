import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { lireSession } from './middlewares/authentification.js';
import { routesComptes } from './fonctionnalites/comptes/comptes.routes.js';
import { routesQuiz } from './fonctionnalites/quiz/quiz.routes.js';
import { routeIntrouvable, gestionnaireErreurs } from './middlewares/erreurs.js';
import { routesAdmin } from './fonctionnalites/admin/admin.routes.js';
import { routesParties } from './fonctionnalites/parties/parties.routes.js';
import { routesExamens } from './fonctionnalites/examens/examens.routes.js';
import { routesSessions } from './fonctionnalites/sessions/sessions.routes.js';
import { reponsesEnCamelCase } from './middlewares/camelCase.js';
export const app = express();

app.disable('x-powered-by');                  // ne pas annoncer « Express » aux attaquants
app.use(helmet());                            // en-têtes de sécurité
app.use(express.json({ limit: '100kb' }));    // refuse les corps de requête trop gros
app.use(cookieParser());                      // lit les cookies (dont la session)
app.use(reponsesEnCamelCase);                // toutes les réponses JSON sont en camelCase

// 1. On remplit le routeur de l'API…
const api = express.Router();
api.use(lireSession);                         // d'abord : savoir qui est connecté
api.use(routesComptes);
api.use(routesQuiz);
api.use(routesParties);
api.use(routesAdmin);
api.use(routesExamens);
api.use(routesSessions);

// 2. …puis on le branche sur /api/v1
app.use('/api/v1', api);

app.use(routeIntrouvable);                    // 404 pour tout le reste
app.use(gestionnaireErreurs);                 // toujours en dernier