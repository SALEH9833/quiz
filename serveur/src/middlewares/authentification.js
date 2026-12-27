import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ErreurApi } from './erreurs.js';
import { trouverPourSession, changerLangue } from '../fonctionnalites/comptes/comptes.depot.js';

export const NOM_COOKIE = 'session';
// Chaque sorte de jeton a son audience : un jeton de partie ou de salle ne vaut jamais comme session
const AUDIENCE_SESSION = 'quiz-session';

// Le cookie de session : httpOnly (invisible pour JavaScript), sameSite strict (anti-CSRF), HTTPS en production.
// Il ne vit que le temps d'inactivité autorisé : chaque requête le prolonge (voir lireSession).
export const cookieBase = {
  httpOnly: true,
  sameSite: 'strict',
  secure: config.production,
  path: '/',
};
export const cookieSession = () => ({ ...cookieBase, maxAge: config.inactiviteMinutes * 60 * 1000 });

// Un jeton valable pendant le temps d'inactivité ; « debut » = l'heure de la connexion (gardée à chaque renouvellement)
export function creerJeton(id, debut = Math.floor(Date.now() / 1000)) {
  return jwt.sign({ sub: id, debut }, config.jwtSecret, {
    algorithm: 'HS256', audience: AUDIENCE_SESSION, expiresIn: `${config.inactiviteMinutes}m`,
  });
}
const RENOUVELER_APRES = 60;   // secondes : au plus un nouveau cookie par minute

// Sur chaque requête : req.utilisateur = l'utilisateur connecté, ou null (invité)
export async function lireSession(req, res, next) {
  req.utilisateur = null;
  const jeton = req.cookies?.[NOM_COOKIE];
  if (!jeton) return next();

  let sub;
  let iat;
  let debut;
  try {
    ({ sub, iat, debut } = jwt.verify(jeton, config.jwtSecret, { algorithms: ['HS256'], audience: AUDIENCE_SESSION }));
  } catch {
    // Jeton faux ou expiré (30 min sans activité) : on continue en invité, et le navigateur l'oublie
    res.clearCookie(NOM_COOKIE, cookieBase);
    return next();
  }
  const trouve = await trouverPourSession(sub);
  if (!trouve?.actif) return next();       // RG-17 : compte désactivé = déconnecté
  const { mot_de_passe_change_le: change, ...utilisateur } = trouve;
  // Mot de passe réinitialisé après l'ouverture de cette session : elle ne vaut plus rien
  if (change && iat < Math.floor(new Date(change).getTime() / 1000)) return next();
  req.utilisateur = utilisateur;
  // Le site est utilisé dans une autre langue : le compte la retient (pour ses e-mails), sans attendre
  if (req.get('x-langue') && req.langue && utilisateur.langue !== req.langue) {
    changerLangue(utilisateur.id, req.langue).catch(() => {});
  }
  // Activité : on prolonge la session (fenêtre glissante), sauf au-delà de 12 h depuis la connexion
  const maintenant = Math.floor(Date.now() / 1000);
  const depuis = debut ?? iat;
  if (maintenant - iat > RENOUVELER_APRES && maintenant - depuis < config.sessionMaxHeures * 3600) {
    res.cookie(NOM_COOKIE, creerJeton(sub, depuis), cookieSession());
  }
  next();
}

export function exigerConnexion(req, res, next) {
  if (!req.utilisateur) throw new ErreurApi(401, 'Connexion requise');
  next();
}