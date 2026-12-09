import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './comptes.depot.js';

const COUT_BCRYPT = 12;
const DUREE_SESSION = '1d';
// Sert à comparer même quand l'e-mail n'existe pas : même temps de réponse
const HACHE_FACTICE = bcrypt.hashSync('mot-de-passe-factice', COUT_BCRYPT);

function valider({ pseudo, email, motDePasse }) {
  if (typeof pseudo !== 'string' || !/^[A-Za-z0-9_-]{3,30}$/.test(pseudo)) {
    throw new ErreurApi(400, 'Pseudo : 3 à 30 caractères (lettres, chiffres, _ ou -)');
  }
  if (typeof email !== 'string' || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ErreurApi(400, 'Adresse e-mail invalide');
  }
  if (typeof motDePasse !== 'string' || motDePasse.length < 10 || Buffer.byteLength(motDePasse) > 72) {
    throw new ErreurApi(400, 'Mot de passe : au moins 10 caractères');
  }
}

export async function inscrire(donnees) {
  valider(donnees);
  const motDePasseHache = await bcrypt.hash(donnees.motDePasse, COUT_BCRYPT);
  try {
    return await depot.creerUtilisateur({
      pseudo: donnees.pseudo,
      email: donnees.email.toLowerCase(),
      motDePasseHache,
    });
  } catch (err) {
    if (err.code === '23505') {            // violation de UNIQUE (RG-16)
      throw new ErreurApi(409, 'Ce pseudo ou cet e-mail est déjà utilisé');
    }
    throw err;
  }
}

export async function connecter({ email, motDePasse }) {
  if (typeof email !== 'string' || typeof motDePasse !== 'string') {
    throw new ErreurApi(400, 'E-mail et mot de passe requis');
  }
  const utilisateur = await depot.trouverParEmailAvecHache(email.toLowerCase());
  const correct = await bcrypt.compare(motDePasse, utilisateur?.mot_de_passe_hache ?? HACHE_FACTICE);

  // Un seul message, quel que soit le problème : on ne dit pas si l'e-mail existe
  if (!utilisateur || !correct || !utilisateur.actif) {
    throw new ErreurApi(401, 'E-mail ou mot de passe incorrect');
  }
  const { mot_de_passe_hache, ...publique } = utilisateur;
  return publique;
}

export function creerJeton(utilisateur) {
  return jwt.sign({ sub: utilisateur.id }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: DUREE_SESSION,
  });
}