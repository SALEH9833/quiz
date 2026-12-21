// Un visiteur sans compte : reconnu par un cookie « visiteur » (un identifiant tiré au hasard, valable un an).
// Il sert à garder sa réaction sur une annonce et à lui laisser effacer ses propres commentaires.
// Effacer ses cookies fait de lui un nouveau visiteur : les limites par adresse IP freinent les abus.
import { randomUUID } from 'node:crypto';
import { cookieBase } from '../middlewares/authentification.js';
import { ErreurApi } from '../middlewares/erreurs.js';

export const COOKIE_VISITEUR = 'visiteur';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UN_AN = 365 * 24 * 60 * 60 * 1000;

// L'identifiant du visiteur, ou null (pas de cookie, ou cookie trafiqué)
export function lireVisiteur(req) {
  const v = req.cookies?.[COOKIE_VISITEUR];
  return typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null;
}

// L'identifiant du visiteur, créé au besoin (et le cookie prolongé d'un an)
export function visiteur(req, res) {
  const v = lireVisiteur(req) ?? randomUUID();
  res.cookie(COOKIE_VISITEUR, v, { ...cookieBase, maxAge: UN_AN });
  req.cookies = { ...req.cookies, [COOKIE_VISITEUR]: v };   // la suite de la requête le reconnaît déjà
  return v;
}

// Qui agit : { utilisateurId } pour un compte, { visiteur } sinon
export function auteur(req, res, creer = true) {
  if (req.utilisateur) return { utilisateurId: req.utilisateur.id, visiteur: null };
  return { utilisateurId: null, visiteur: creer ? visiteur(req, res) : lireVisiteur(req) };
}

// Le nom choisi par un visiteur (2 à 40 caractères), « Visiteur » s'il n'en donne pas
export function nomVisiteur(v) {
  if (v === undefined || v === null || v === '') return 'Visiteur';
  if (typeof v !== 'string') throw new ErreurApi(400, 'Nom : un texte est attendu');
  const nom = v.trim().replace(/\s+/g, ' ');
  if (!nom) return 'Visiteur';
  if (nom.length < 2 || nom.length > 40) throw new ErreurApi(400, 'Nom : 2 à 40 caractères');
  return nom;
}

// Sans compte, pas de lien dans un texte : c'est la porte d'entrée des robots publicitaires
const LIEN = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|net|org|info|biz|xyz|ru|cn|top|site|online|shop|ma|fr|io|me|link|click)\b)/i;
export function refuserLiens(texte) {
  if (LIEN.test(texte)) throw new ErreurApi(400, 'Sans compte, les liens ne sont pas acceptés : connectez-vous pour en mettre un');
}
