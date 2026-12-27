import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { lireSession } from './middlewares/authentification.js';
import { routesComptes } from './fonctionnalites/comptes/comptes.routes.js';
import { routesQuiz } from './fonctionnalites/quiz/quiz.routes.js';
import { routeIntrouvable, gestionnaireErreurs } from './middlewares/erreurs.js';
import { routesAdmin } from './fonctionnalites/admin/admin.routes.js';
import { routesParties } from './fonctionnalites/parties/parties.routes.js';
import { routesExamens } from './fonctionnalites/examens/examens.routes.js';
import { routesSessions } from './fonctionnalites/sessions/sessions.routes.js';
import { routesProfesseurs } from './fonctionnalites/professeurs/professeurs.routes.js';
import { routesImages } from './fonctionnalites/images/images.js';
import { routesAnnonces } from './fonctionnalites/annonces/annonces.js';
import { routesInteractions } from './fonctionnalites/annonces/interactions.js';
import { routesClasses } from './fonctionnalites/classes/classes.routes.js';
import { routesMessages } from './fonctionnalites/messages/messages.routes.js';
import { routesAvis } from './fonctionnalites/avis/avis.js';
import { routesProfils } from './fonctionnalites/profils/profils.js';
import { routesCours } from './fonctionnalites/cours/cours.js';
import { routesVisibilite } from './fonctionnalites/quiz/visibilite.js';
import { routesDiscussions } from './fonctionnalites/messages/discussions.js';
import { routesPhoto } from './fonctionnalites/comptes/photo.js';
import { reponsesEnCamelCase } from './middlewares/camelCase.js';
import { config } from './config.js';
import { confianceProxy } from './securite/ipClient.js';
import { clePersonne } from './securite/cleLimite.js';
import { bloquerSondes, surveiller } from './securite/journal.js';
import { apercuPage, injecter, planDuSite } from './partage.js';
import { lireLangue, langueValide } from './langue.js';
import { routesNotifications } from './fonctionnalites/notifications/notifications.js';
export const app = express();

app.disable('x-powered-by');                  // ne pas annoncer « Express » aux attaquants
// En ligne (Render), un proxy est devant le serveur : la vraie adresse IP du visiteur est dans
// X-Forwarded-For. Sans ça, les limites d'essais compteraient tout le monde comme une seule personne.
// Si Cloudflare est aussi devant (nuage orange), on remonte jusqu'au visiteur, en ne croyant que Cloudflare.
if (config.production) app.set('trust proxy', confianceProxy);
// Annonces (seulement si ADSENSE_CLIENT est configuré) : les adresses du script, des cadres et des mesures
const ANNONCES = config.annonces ? {
  script: ['https://pagead2.googlesyndication.com', 'https://*.googlesyndication.com', 'https://*.adtrafficquality.google', 'https://fundingchoicesmessages.google.com'],
  cadres: ['https://googleads.g.doubleclick.net', 'https://tpc.googlesyndication.com', 'https://*.googlesyndication.com', 'https://www.google.com', 'https://*.adtrafficquality.google', 'https://fundingchoicesmessages.google.com'],
  connexions: ['https://*.googlesyndication.com', 'https://*.adtrafficquality.google', 'https://*.doubleclick.net', 'https://fundingchoicesmessages.google.com'],
} : { script: [], cadres: [], connexions: [] };
const JSDELIVR = 'https://cdn.jsdelivr.net';
export const BAC_A_SABLE = [
  "default-src 'none'", `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' ${JSDELIVR} blob:`, 'worker-src blob:',
  `connect-src ${JSDELIVR}`, "style-src 'unsafe-inline'", "frame-ancestors 'self'", "base-uri 'none'", "form-action 'none'",
].join('; ');
app.use(helmet({                              // en-têtes de sécurité
  contentSecurityPolicy: {
    // Les images des questions et les avatars viennent d'autres sites (https) ; le QR code est une image data:
    // Cloudflare Web Analytics : le script de mesure d'audience et l'adresse où il envoie les visites
    directives: {
      'img-src': ["'self'", 'data:', 'https:'],
      'script-src': ["'self'", 'https://static.cloudflareinsights.com', ...ANNONCES.script],
      'connect-src': ["'self'", 'https://cloudflareinsights.com', ...ANNONCES.connexions],
      ...(config.annonces ? { 'frame-src': ["'self'", ...ANNONCES.cadres] } : {}),
    },
  },
}));
// L'import de questions (Excel, CSV) : jusqu'à 200 questions d'un coup, donc un corps plus gros autorisé
app.use(/^\/api\/v1\/createur\/quiz\/[^/]+\/questions\/import$/, express.json({ limit: '2mb' }));
app.use(/^\/api\/v1\/createur\/cours(\/[^/]+)?$/, express.json({ limit: '1mb' }));   // un cours et ses chapitres
app.use(express.json({ limit: '100kb' }));    // refuse les corps de requête trop gros
app.use(cookieParser());                      // lit les cookies (dont la session)
app.use(reponsesEnCamelCase);                // toutes les réponses JSON sont en camelCase
app.use(surveiller);                          // journal de sécurité : connexions échouées, limites, accès refusés
app.use(bloquerSondes);                       // /.env, /wp-login.php… : noté, et 404

// Garde-fou contre l'inondation de requêtes. Pour l'API, on compte PAR PERSONNE quand un jeton signé dit qui elle
// est (compte, élève d'une session, partie d'un invité) : 130 élèves sur le Wi-Fi de l'école, qui suivent une
// session chaque seconde (environ 8 000 requêtes par minute à eux tous), ne se bloquent plus les uns les autres.
// Sans jeton, on compte par adresse IP. Les routes sensibles ont en plus leur propre limite.
const limites = (limit, message, keyGenerator) => rateLimit({
  windowMs: 60 * 1000,
  limit,
  ...(keyGenerator ? { keyGenerator } : {}),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: message },
});
// 600 par minute pour une personne connue (10 par seconde), 3 000 pour une adresse IP sans jeton
const limiteApi = limites((req) => (clePersonne(req).startsWith('ip:') ? 3000 : 600), 'Trop de requêtes, réessayez dans une minute', clePersonne);
const limiteSite = limites(600, 'Trop de requêtes, réessayez dans une minute');
app.use('/api', limiteApi);

// 1. On remplit le routeur de l'API…
const api = express.Router();
api.use(lireLangue);                          // la langue du site (X-Langue) pour les messages
api.use(lireSession);                         // d'abord : savoir qui est connecté
api.use(routesComptes);
api.use(routesQuiz);
api.use(routesParties);
api.use(routesAdmin);
api.use(routesExamens);
api.use(routesSessions);
api.use(routesProfesseurs);
api.use(routesImages);
api.use(routesAnnonces);
api.use(routesInteractions);
api.use(routesClasses);
api.use(routesMessages);
api.use(routesAvis);
api.use(routesProfils);
api.use(routesCours);
api.use(routesVisibilite);
api.use(routesDiscussions);
api.use(routesPhoto);
api.use(routesNotifications);

// 2. …puis on le branche sur /api/v1
app.use('/api/v1', api);
app.use('/api', routeIntrouvable);            // une route d'API inconnue : 404 en JSON

// ads.txt : déclare l'éditeur autorisé à vendre les annonces du site (seulement si ADSENSE_CLIENT est configuré)
app.get('/ads.txt', (req, res) => {
  if (!config.annonces) return routeIntrouvable(req, res);
  res.type('text/plain').send(`google.com, ${config.annonces.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
});

// 3. Le site React construit (npm run build) : en ligne, Express sert le site ET l'API à la même adresse,
// donc les cookies httpOnly et SameSite=Strict fonctionnent comme en développement.
// fileURLToPath : un vrai chemin du système (C:\… sous Windows), pas « /C:/… » (le site répondait 500 sous Windows)
const site = fileURLToPath(new URL('../../client/dist/', import.meta.url));
const dansSite = (chemin) => fileURLToPath(new URL(chemin, new URL('../../client/dist/', import.meta.url)));
if (!config.test && existsSync(site)) {
  const accueil = dansSite('index.html');
  app.use('/assets', express.static(dansSite('assets/'), { immutable: true, maxAge: '1y' }));   // noms avec empreinte
  // Le bac à sable des terminaux de cours : sa propre politique de sécurité. Il tourne dans un cadre isolé (origine
  // opaque) ; il peut évaluer le code de l'élève et charger Python et SQLite depuis cdn.jsdelivr.net, rien d'autre.
  app.get('/bac-a-sable.html', limiteSite, (req, res) => res.sendFile(dansSite('bac-a-sable.html'), { headers: {
    'Content-Security-Policy': BAC_A_SABLE, 'Cache-Control': 'no-cache',
  } }));
  // Le service worker de l'application : toujours relu (sinon une mise à jour du site mettrait des jours à arriver)
  app.get('/sw.js', limiteSite, (req, res) => res.sendFile(dansSite('sw.js'), { headers: {
    'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/',
  } }));
  // Le plan du site pour les moteurs de recherche : toutes les pages publiques, à jour (gardé 1 h)
  app.get('/sitemap.xml', limiteSite, async (req, res) => {
    const adresse = (readFileSync(accueil, 'utf8').match(/<link rel="canonical" href="(https?:\/\/[^"/]+)/) ?? [])[1] ?? config.urlSite;
    res.set('Cache-Control', 'public, max-age=3600').type('application/xml').send(await planDuSite(adresse));
  });
  app.use(express.static(site, { index: false }));
  // security.txt (RFC 9116) : comment signaler une faille. Le dossier commence par un point, express.static l'ignore
  app.get('/.well-known/security.txt', limiteSite, (req, res) => res.sendFile(dansSite('.well-known/security.txt'), { dotfiles: 'allow' }));
  // Toute autre adresse (/quiz/…, /rejoindre/123456…) : c'est React Router qui affiche la bonne page
  // Pour /quiz/…, /jouer/…, /cours/… et /prof/…, les balises d'aperçu (titre, description, image) sont celles de
  // ce contenu, pour que le lien partagé sur WhatsApp ou Facebook montre le bon titre (voir partage.js).
  const pageAccueil = readFileSync(accueil, 'utf8');
  app.get(/.*/, limiteSite, async (req, res) => {
    let page = pageAccueil;
    // ?langue=en ou ar : la page dans cette langue (pour les moteurs de recherche et les liens partagés)
    const langue = langueValide(typeof req.query.langue === 'string' ? req.query.langue : 'fr');
    try { page = injecter(pageAccueil, await apercuPage(req.path, langue), { chemin: req.path, langue }); } catch { /* base indisponible : aperçu général */ }
    res.set('Cache-Control', 'no-cache').type('html').send(page);
  });
}

app.use(routeIntrouvable);                    // 404 pour tout le reste
app.use(gestionnaireErreurs);                 // toujours en dernier