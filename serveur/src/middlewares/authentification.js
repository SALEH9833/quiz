import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ErreurApi } from './erreurs.js';
import { trouverParId } from '../fonctionnalites/comptes/comptes.depot.js';

export const NOM_COOKIE = 'session';

// Sur chaque requête : req.utilisateur = l'utilisateur connecté, ou null (invité)
export async function lireSession(req, res, next) {
  req.utilisateur = null;
  const jeton = req.cookies?.[NOM_COOKIE];
  if (!jeton) return next();

  let sub;
  try {
    ({ sub } = jwt.verify(jeton, config.jwtSecret, { algorithms: ['HS256'] }));
  } catch {
    return next();                         // jeton faux ou expiré : on continue en invité
  }
  const utilisateur = await trouverParId(sub);
  if (utilisateur?.actif) req.utilisateur = utilisateur;   // RG-17 : compte désactivé = déconnecté
  next();
}

export function exigerConnexion(req, res, next) {
  if (!req.utilisateur) throw new ErreurApi(401, 'Connexion requise');
  next();
}