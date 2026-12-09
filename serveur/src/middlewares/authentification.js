import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ErreurApi } from './erreurs.js';
import { trouverPourSession } from '../fonctionnalites/comptes/comptes.depot.js';

export const NOM_COOKIE = 'session';

// Sur chaque requête : req.utilisateur = l'utilisateur connecté, ou null (invité)
export async function lireSession(req, res, next) {
  req.utilisateur = null;
  const jeton = req.cookies?.[NOM_COOKIE];
  if (!jeton) return next();

  let sub;
  let iat;
  try {
    ({ sub, iat } = jwt.verify(jeton, config.jwtSecret, { algorithms: ['HS256'] }));
  } catch {
    return next();                         // jeton faux ou expiré : on continue en invité
  }
  const trouve = await trouverPourSession(sub);
  if (!trouve?.actif) return next();       // RG-17 : compte désactivé = déconnecté
  const { mot_de_passe_change_le: change, ...utilisateur } = trouve;
  // Mot de passe réinitialisé après l'ouverture de cette session : elle ne vaut plus rien
  if (change && iat < Math.floor(new Date(change).getTime() / 1000)) return next();
  req.utilisateur = utilisateur;
  next();
}

export function exigerConnexion(req, res, next) {
  if (!req.utilisateur) throw new ErreurApi(401, 'Connexion requise');
  next();
}