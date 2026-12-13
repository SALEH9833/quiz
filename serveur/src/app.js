import { existsSync } from 'node:fs';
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
import { config } from './config.js';
export const app = express();

app.disable('x-powered-by');                  // ne pas annoncer « Express » aux attaquants
// En ligne (Render), un proxy est devant le serveur : la vraie adresse IP du visiteur est dans
// X-Forwarded-For. Sans ça, les limites d'essais compteraient tout le monde comme une seule personne.
if (config.production) app.set('trust proxy', 1);
app.use(helmet({                              // en-têtes de sécurité
  contentSecurityPolicy: {
    // Les images des questions et les avatars viennent d'autres sites (https) ; le QR code est une image data:
    // Cloudflare Web Analytics : le script de mesure d'audience et l'adresse où il envoie les visites
    directives: {
      'img-src': ["'self'", 'data:', 'https:'],
      'script-src': ["'self'", 'https://static.cloudflareinsights.com'],
      'connect-src': ["'self'", 'https://cloudflareinsights.com'],
    },
  },
}));
// L'import de questions (Excel, CSV) : jusqu'à 200 questions d'un coup, donc un corps plus gros autorisé
app.use(/^\/api\/v1\/createur\/quiz\/[^/]+\/questions\/import$/, express.json({ limit: '2mb' }));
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
app.use('/api', routeIntrouvable);            // une route d'API inconnue : 404 en JSON

// 3. Le site React construit (npm run build) : en ligne, Express sert le site ET l'API à la même adresse,
// donc les cookies httpOnly et SameSite=Strict fonctionnent comme en développement.
const site = new URL('../../client/dist/', import.meta.url);
if (!config.test && existsSync(site)) {
  const accueil = new URL('index.html', site).pathname;
  app.use('/assets', express.static(new URL('assets/', site).pathname, { immutable: true, maxAge: '1y' }));   // noms avec empreinte
  app.use(express.static(site.pathname, { index: false }));
  // security.txt (RFC 9116) : comment signaler une faille. Le dossier commence par un point, express.static l'ignore
  app.get('/.well-known/security.txt', (req, res) => res.sendFile(new URL('.well-known/security.txt', site).pathname, { dotfiles: 'allow' }));
  // Toute autre adresse (/quiz/…, /rejoindre/123456…) : c'est React Router qui affiche la bonne page
  app.get(/.*/, (req, res) => res.sendFile(accueil, { headers: { 'Cache-Control': 'no-cache' } }));
}

app.use(routeIntrouvable);                    // 404 pour tout le reste
app.use(gestionnaireErreurs);                 // toujours en dernier