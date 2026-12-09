import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './comptes.depot.js';

const COUT_BCRYPT = 12;
const DUREE_SESSION = '1d';
// Sert à comparer même quand l'e-mail n'existe pas : même temps de réponse
const HACHE_FACTICE = bcrypt.hashSync('mot-de-passe-factice', COUT_BCRYPT);

const PSEUDO = /^[A-Za-z0-9_]{3,30}$/;     // pas de tiret : un pseudo « -… » serait dangereux dans un export CSV
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validerPseudo(pseudo) {
  if (typeof pseudo !== 'string' || !PSEUDO.test(pseudo)) {
    throw new ErreurApi(400, 'Pseudo : 3 à 30 caractères (lettres, chiffres ou _)');
  }
}

function validerEmail(email) {
  if (typeof email !== 'string' || email.length > 255 || !EMAIL.test(email)) {
    throw new ErreurApi(400, 'Adresse e-mail invalide');
  }
}

function validerMotDePasse(motDePasse) {
  if (typeof motDePasse !== 'string' || motDePasse.length < 10 || Buffer.byteLength(motDePasse) > 72) {
    throw new ErreurApi(400, 'Mot de passe : au moins 10 caractères');
  }
}

function valider({ pseudo, email, motDePasse }) {
  validerPseudo(pseudo);
  validerEmail(email);
  validerMotDePasse(motDePasse);
}

function doublon(err) {
  if (err.code === '23505') {              // violation de UNIQUE (RG-16)
    throw new ErreurApi(409, 'Ce pseudo ou cet e-mail est déjà utilisé');
  }
  throw err;
}

export async function inscrire(donnees) {
  valider(donnees);
  const motDePasseHache = await bcrypt.hash(donnees.motDePasse, COUT_BCRYPT);
  return depot.creerUtilisateur({
    pseudo: donnees.pseudo,
    email: donnees.email.toLowerCase(),
    motDePasseHache,
  }).catch(doublon);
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

// BF-P11 : pseudo et avatar librement ; e-mail et mot de passe exigent le mot de passe actuel
export async function modifierProfil(utilisateur, donnees) {
  const { pseudo, email, avatar, nouveauMotDePasse, motDePasseActuel } = donnees;
  const champs = {};

  if (pseudo !== undefined) {
    validerPseudo(pseudo);
    champs.pseudo = pseudo;
  }
  if (avatar !== undefined) {
    if (avatar === null || avatar === '') {
      champs.avatar = null;                                    // retirer l'avatar
    } else if (typeof avatar !== 'string' || avatar.length > 500 || !avatar.startsWith('https://')) {
      throw new ErreurApi(400, "L'avatar doit être une adresse https:// (500 caractères au maximum)");
    } else {
      champs.avatar = avatar;
    }
  }
  if (email !== undefined) {
    validerEmail(email);
    champs.email = email.toLowerCase();
  }
  if (nouveauMotDePasse !== undefined) {
    validerMotDePasse(nouveauMotDePasse);
  }
  if (Object.keys(champs).length === 0 && nouveauMotDePasse === undefined) {
    throw new ErreurApi(400, 'Rien à modifier : pseudo, avatar, email ou nouveauMotDePasse');
  }

  // Un vol de session ne doit pas suffire pour changer l'e-mail ou le mot de passe
  if (champs.email !== undefined || nouveauMotDePasse !== undefined) {
    if (typeof motDePasseActuel !== 'string') {
      throw new ErreurApi(400, 'motDePasseActuel est obligatoire pour changer l’e-mail ou le mot de passe');
    }
    const complet = await depot.trouverParIdAvecHache(utilisateur.id);
    if (!(await bcrypt.compare(motDePasseActuel, complet.mot_de_passe_hache))) {
      throw new ErreurApi(403, 'Mot de passe actuel incorrect');
    }
    if (nouveauMotDePasse !== undefined) {
      champs.motDePasseHache = await bcrypt.hash(nouveauMotDePasse, COUT_BCRYPT);
    }
  }

  return depot.modifierUtilisateur(utilisateur.id, champs).catch(doublon);
}

export function historique(utilisateur) {                                      // BF-P10
  return depot.listerPartiesDuJoueur(utilisateur.id);
}
