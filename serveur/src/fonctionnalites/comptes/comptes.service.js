import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { creerJeton as jetonSession } from '../../middlewares/authentification.js';
import { envoyerCourriel } from '../../courriel.js';
import { t } from '../../langue.js';
import * as depot from './comptes.depot.js';
import jwt from 'jsonwebtoken';
import * as df from '../../securite/deuxFacteurs.js';

const COUT_BCRYPT = 12;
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

export { validerPseudo, validerEmail };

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
  // Double authentification : pas encore de session, seulement un jeton de 5 minutes pour donner le code
  if (publique.deux_facteurs_actif) {
    return { deuxFacteurs: true, jeton: jwt.sign({ sub: publique.id }, config.jwtSecret, { algorithm: 'HS256', audience: AUDIENCE_2FA, expiresIn: '5m' }) };
  }
  return publique;
}

// ---------- Double authentification (BF-C34) ----------
const AUDIENCE_2FA = 'quiz-deux-facteurs';

// 2e étape de la connexion : le jeton de la 1re étape + le code de l'application (ou un code de secours)
export async function connecterAvecCode({ jeton, code }) {
  let id;
  try {
    ({ sub: id } = jwt.verify(String(jeton ?? ''), config.jwtSecret, { algorithms: ['HS256'], audience: AUDIENCE_2FA }));
  } catch {
    throw new ErreurApi(401, 'Délai dépassé : reconnectez-vous avec votre mot de passe', 'JETON_EXPIRE');
  }
  const u = await depot.deuxFacteurs(id);
  if (!u?.actif || !u.deux_facteurs_actif) throw new ErreurApi(401, 'Reconnectez-vous avec votre mot de passe', 'JETON_EXPIRE');
  if (!(await codeJuste(u, code))) throw new ErreurApi(401, 'Code incorrect', 'CODE_FAUX');
  return depot.trouverParId(id);
}

// Un code à 6 chiffres de l'application, ou un code de secours (à usage unique)
async function codeJuste(u, code) {
  const texte = String(code ?? '').trim();
  if (/^\d{3}\s?\d{3}$/.test(texte)) {
    const pas = df.verifierCode(df.dechiffrer(u.deux_facteurs_secret), texte, u.deux_facteurs_dernier_pas);
    return pas !== null && depot.retenirPas(u.id, pas);
  }
  if (/^[a-z2-7]{5}-?[a-z2-7]{5}$/i.test(texte)) return depot.utiliserSecours(u.id, df.empreinteSecours(texte));
  return false;
}

export async function preparerDeuxFacteurs(utilisateur) {
  const u = await depot.deuxFacteurs(utilisateur.id);
  if (u.deux_facteurs_actif) throw new ErreurApi(409, 'La double authentification est déjà active', 'DEJA_ACTIVE');
  const cle = df.nouvelleCle();
  await depot.preparerDeuxFacteurs(utilisateur.id, df.chiffrer(cle));
  return { secret: df.base32(cle), adresse: df.adresseOtp(cle, u.email) };
}

export async function activerDeuxFacteurs(utilisateur, { code }) {
  const u = await depot.deuxFacteurs(utilisateur.id);
  if (u.deux_facteurs_actif) throw new ErreurApi(409, 'La double authentification est déjà active', 'DEJA_ACTIVE');
  if (!u.deux_facteurs_secret) throw new ErreurApi(400, 'Commencez par scanner le QR code', 'PAS_PREPAREE');
  const pas = df.verifierCode(df.dechiffrer(u.deux_facteurs_secret), String(code ?? ''));
  if (pas === null) throw new ErreurApi(400, 'Code incorrect : vérifiez l’heure de votre téléphone et réessayez', 'CODE_FAUX');
  const codes = df.nouveauxCodesSecours();
  if (!(await depot.activerDeuxFacteurs(utilisateur.id, pas, codes.map(df.empreinteSecours)))) {
    throw new ErreurApi(409, 'La double authentification est déjà active', 'DEJA_ACTIVE');
  }
  return { codesSecours: codes };
}

// Désactiver ou refaire ses codes de secours : le mot de passe ET un code (l'appareil peut être resté ouvert)
async function verifierIdentite(utilisateur, { motDePasse, code }) {
  const avecHache = await depot.trouverParIdAvecHache(utilisateur.id);
  const u = await depot.deuxFacteurs(utilisateur.id);
  if (!u.deux_facteurs_actif) throw new ErreurApi(409, 'La double authentification n’est pas active', 'PAS_ACTIVE');
  if (typeof motDePasse !== 'string' || !(await bcrypt.compare(motDePasse, avecHache.mot_de_passe_hache))) {
    throw new ErreurApi(403, 'Mot de passe incorrect');
  }
  if (!(await codeJuste(u, code))) throw new ErreurApi(403, 'Code incorrect', 'CODE_FAUX');
}

export async function desactiverDeuxFacteurs(utilisateur, donnees) {
  await verifierIdentite(utilisateur, donnees);
  await depot.desactiverDeuxFacteurs(utilisateur.id);
}

export async function nouveauxCodesSecours(utilisateur, donnees) {
  await verifierIdentite(utilisateur, donnees);
  const codes = df.nouveauxCodesSecours();
  await depot.remplacerSecours(utilisateur.id, codes.map(df.empreinteSecours));
  return { codesSecours: codes };
}

export function creerJeton(utilisateur) {
  return jetonSession(utilisateur.id);
}

// BF-P11 : pseudo et avatar librement ; e-mail et mot de passe exigent le mot de passe actuel
export async function modifierProfil(utilisateur, donnees) {
  const { pseudo, email, avatar, messagesDe, nouveauMotDePasse, motDePasseActuel } = donnees;
  const champs = {};

  if (pseudo !== undefined) {
    validerPseudo(pseudo);
    champs.pseudo = pseudo;
  }
  // La photo s'envoie depuis l'appareil (POST /comptes/moi/photo) ; ici, on peut seulement la retirer
  if (avatar !== undefined) {
    if (avatar !== null && avatar !== '') throw new ErreurApi(400, 'La photo s’envoie depuis votre appareil (pas d’adresse d’un autre site)');
    champs.avatar = null;
  }
  // Qui peut m'écrire : tout le monde, ou seulement ma classe (et mes professeurs)
  if (messagesDe !== undefined) {
    if (!['TOUS', 'CLASSE'].includes(messagesDe)) throw new ErreurApi(400, 'messagesDe : TOUS ou CLASSE');
    champs.messagesDe = messagesDe;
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

// ---------- Mot de passe oublié ----------
// Le lien contient un jeton aléatoire de 256 bits ; la base n'en garde que l'empreinte SHA-256.
const DUREE_LIEN_MINUTES = 30;
const DUREE_LIEN_ADMIN_MINUTES = 24 * 60;
const empreinte = (jeton) => createHash('sha256').update(jeton).digest('hex');

async function nouveauLien(utilisateurId, minutes, page = 'reinitialiser') {
  const jeton = randomBytes(32).toString('base64url');
  const expireLe = await depot.creerReinitialisation(utilisateurId, empreinte(jeton), minutes);
  return { lien: `${config.urlSite}/${page}/${jeton}`, expireLe };
}

// Compte professeur accepté : le lien d'activation (7 jours, une fois) prouve que l'e-mail est bien le sien
export const DUREE_ACTIVATION_JOURS = 7;
export function lienActivation(utilisateurId) {
  return nouveauLien(utilisateurId, DUREE_ACTIVATION_JOURS * 24 * 60, 'activer');
}

// Élève inscrit par son professeur : le lien pour choisir son mot de passe (7 jours, une fois)
export function lienBienvenue(utilisateurId) {
  return nouveauLien(utilisateurId, DUREE_ACTIVATION_JOURS * 24 * 60, 'bienvenue');
}

// Un compte créé par l'admin n'a pas encore de mot de passe connu : un haché d'un secret jeté aussitôt
export function hacheInutilisable() {
  return bcrypt.hash(randomBytes(32).toString('base64url'), COUT_BCRYPT);
}

// Toujours la même réponse, que l'e-mail existe ou non : on ne révèle pas qui a un compte
export async function motDePasseOublie({ email } = {}, langue) {
  if (typeof email !== 'string' || email.length > 255 || !EMAIL.test(email)) {
    throw new ErreurApi(400, 'Adresse e-mail invalide');
  }
  const utilisateur = await depot.trouverParEmailAvecHache(email.toLowerCase());
  if (!utilisateur?.actif) return;
  const { lien } = await nouveauLien(utilisateur.id, DUREE_LIEN_MINUTES);
  await envoyerCourriel({
    a: utilisateur.email,
    langue: langue ?? utilisateur.langue,
    sujet: 'Réinitialiser votre mot de passe',
    texte: 'Bonjour {pseudo},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable {DUREE_LIEN_MINUTES} minutes, une seule fois) :\n{lien}\n\nSi vous n\'avez rien demandé, ignorez ce message.',
      valeurs: { pseudo: utilisateur.pseudo, DUREE_LIEN_MINUTES, lien },
  });
}

// L'admin crée un lien pour un utilisateur (valable 24 h) et le lui transmet lui-même
export async function lienAdmin(id) {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) throw new ErreurApi(400, 'Utilisateur : identifiant invalide');
  const utilisateur = await depot.trouverParId(id);
  if (!utilisateur) throw new ErreurApi(404, 'Utilisateur introuvable');
  if (!utilisateur.actif) throw new ErreurApi(409, 'Compte désactivé : réactivez-le d’abord');
  return nouveauLien(utilisateur.id, DUREE_LIEN_ADMIN_MINUTES);
}

export async function reinitialiser({ jeton, nouveauMotDePasse } = {}) {
  if (typeof jeton !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(jeton)) {
    throw new ErreurApi(400, 'Lien invalide ou expiré : demandez-en un nouveau', 'LIEN_INVALIDE');
  }
  validerMotDePasse(nouveauMotDePasse);
  const hache = await bcrypt.hash(nouveauMotDePasse, COUT_BCRYPT);
  const id = await depot.utiliserReinitialisation(empreinte(jeton), hache);
  if (!id) throw new ErreurApi(400, 'Lien invalide ou expiré : demandez-en un nouveau', 'LIEN_INVALIDE');
}

// ---------- Compte créé par l'administration ----------
// L'admin donne un pseudo, une adresse et un rôle. Personne ne connaît le mot de passe : la personne reçoit
// un lien (7 jours, une fois) pour choisir le sien. Le lien est aussi rendu à l'admin, s'il veut le transmettre.
const ROLES_CREABLES = ['JOUEUR', 'CREATEUR', 'ADMIN'];
export async function creerCompteParAdmin(admin, { pseudo, email, role = 'JOUEUR' } = {}) {
  validerPseudo(pseudo);
  validerEmail(email);
  if (!ROLES_CREABLES.includes(role)) throw new ErreurApi(400, 'Rôle : {v1}', undefined, { v1: ROLES_CREABLES.join(', ') });
  const compte = await depot.creerUtilisateur({
    pseudo: pseudo.trim(), email: email.trim().toLowerCase(), motDePasseHache: await hacheInutilisable(), role,
  }).catch(doublon);
  const { lien, expireLe } = await (role === 'JOUEUR' ? lienBienvenue(compte.id) : lienActivation(compte.id));
  const quoi = t(admin.langue, { JOUEUR: 'un compte', CREATEUR: 'un compte professeur', ADMIN: 'un compte administrateur' }[role]);
  const nomCompte = t(admin.langue, { JOUEUR: 'compte', CREATEUR: 'compte professeur', ADMIN: 'compte administrateur' }[role]);
  await envoyerCourriel({
    a: compte.email,
    langue: admin.langue,
    sujet: 'Votre {v1} sur {v2}',
    texte: 'Bonjour {pseudo},\n\nL\'administration ({pseudo2}) vous a créé {quoi}.\n\nPour l\'activer et choisir votre mot de passe, ouvrez ce lien (valable {DUREE_ACTIVATION_JOURS} jours, une seule fois) :\n{lien}\n\nVotre pseudo : {pseudo}\nVotre identifiant de connexion : cette adresse e-mail.\n\nSi vous ne vous attendiez pas à ce message, ignorez-le.',
      valeurs: { v1: nomCompte, v2: config.urlSite.replace(/^https?:\/\//, ''), pseudo: compte.pseudo, pseudo2: admin.pseudo, quoi, DUREE_ACTIVATION_JOURS, lien },
  });
  return { utilisateur: compte, lien, expireLe };
}
