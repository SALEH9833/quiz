import { config } from '../../config.js';
import { envoyerCourriel } from '../../courriel.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import {
  validerPseudo, validerEmail, lienActivation, hacheInutilisable, DUREE_ACTIVATION_JOURS,
} from '../comptes/comptes.service.js';
import * as depot from './professeurs.depot.js';
import { notifier } from '../notifications/notifications.js';

const STATUTS = ['EN_ATTENTE', 'ACCEPTEE', 'REFUSEE'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function texte(valeur, nom, min, max) {
  const t = typeof valeur === 'string' ? valeur.trim() : '';
  if (t.length < min || t.length > max) throw new ErreurApi(400, '{nom} : {min} à {max} caractères', undefined, { nom, min, max });
  return t;
}

// Les informations du professeur : les mêmes règles que la base
function validerEnseignement({ etablissement, matiere, message, lien } = {}) {
  const infos = {
    etablissement: texte(etablissement, 'Établissement', 2, 150),
    matiere: texte(matiere, 'Matière enseignée', 2, 100),
    message: texte(message, 'Message', 10, 1000),
    lien: null,
  };
  if (typeof lien === 'string' && lien.trim()) {
    let url;
    try { url = new URL(lien.trim()); } catch { url = null; }
    if (!url || url.protocol !== 'https:' || lien.trim().length > 500) {
      throw new ErreurApi(400, 'Lien de preuve : une adresse qui commence par https://');
    }
    infos.lien = url.href;
  }
  return infos;
}

// Déposer une demande. Aucun compte n'est créé ici : seulement la demande, que l'admin acceptera ou refusera.
// Un joueur connecté la dépose avec son propre compte (accepté, ce même compte devient professeur).
export async function deposer(utilisateur, corps = {}, langue = 'fr') {
  // Un élève (inscrit dans une classe) ne demande pas : c'est l'administration qui désigne les professeurs
  if (utilisateur?.classe) throw new ErreurApi(403, 'Un compte élève ne demande pas de compte professeur : c’est l’administration qui désigne les professeurs', 'COMPTE_ELEVE');
  const infos = validerEnseignement(corps);
  let pseudo;
  let email;
  if (utilisateur) {
    if (utilisateur.role !== 'JOUEUR') throw new ErreurApi(409, 'Votre compte a déjà les droits de professeur');
    ({ pseudo, email } = utilisateur);
  } else {
    validerPseudo(corps.pseudo);
    validerEmail(corps.email);
    pseudo = corps.pseudo;
    email = corps.email.trim().toLowerCase();
    if (await depot.pseudoPrisParUnAutre(pseudo, email)) throw new ErreurApi(409, 'Ce pseudo est déjà utilisé, choisissez-en un autre');
  }
  const demande = await depot.creerDemande({ pseudo, email, ...infos }).catch((err) => {
    if (err.code === '23505') throw new ErreurApi(409, 'Une demande est déjà en attente pour cette adresse e-mail');
    throw err;
  });

  await envoyerCourriel({
    a: email,
    langue,
    sujet: 'Votre demande de compte professeur est bien reçue',
    texte: 'Bonjour {pseudo},\n\nNous avons bien reçu votre demande de compte professeur ({etablissement}, {matiere}).\n\nVous recevrez un e-mail dès qu\'elle sera traitée.',
      valeurs: { pseudo, etablissement: infos.etablissement, matiere: infos.matiere },
  });
  const admins = await depot.courrielsAdmins();
  await Promise.all(admins.map((admin) => envoyerCourriel({
    a: admin.email,
    langue: admin.langue,
    sujet: 'Nouvelle demande de compte professeur : {pseudo}',
    texte: '{pseudo} ({email}) demande un compte professeur.\n\nÉtablissement : {etablissement}\nMatière : {matiere}\n\nPour accepter ou refuser :\n{urlSite}/admin/demandes',
      valeurs: { pseudo, email, etablissement: infos.etablissement, matiere: infos.matiere, urlSite: config.urlSite },
  })));
  return demande;
}

export function maDemande(utilisateur) {
  return depot.derniereDemande(utilisateur.email);
}

export function lister({ statut } = {}) {
  if (statut === 'TOUTES') return depot.lister(null);
  const choisi = statut ?? 'EN_ATTENTE';
  if (!STATUTS.includes(choisi)) throw new ErreurApi(400, 'statut : EN_ATTENTE, ACCEPTEE, REFUSEE ou TOUTES');
  return depot.lister(choisi);
}

export const nombreEnAttente = () => depot.nombreEnAttente();

async function envoyerActivation(compteId, pseudo, email) {
  const { lien } = await lienActivation(compteId);
  await envoyerCourriel({
    a: email,
    sujet: 'Votre compte professeur a été créé',
    texte: 'Bonjour {pseudo},\n\nVotre demande est acceptée : votre compte professeur a été créé.\n\nPour confirmer qu\'il s\'agit bien de vous et choisir votre mot de passe, ouvrez ce lien (valable {DUREE_ACTIVATION_JOURS} jours, une seule fois) :\n{lien}\n\nVotre pseudo : {pseudo}\n\nSi vous n\'avez rien demandé, ignorez ce message.',
      valeurs: { pseudo, DUREE_ACTIVATION_JOURS, lien },
  });
}

export async function decider(admin, id, { decision, motif } = {}) {
  if (typeof id !== 'string' || !UUID.test(id)) throw new ErreurApi(400, 'Identifiant invalide');
  if (decision !== 'ACCEPTEE' && decision !== 'REFUSEE') throw new ErreurApi(400, 'decision : ACCEPTEE ou REFUSEE');
  const raison = decision === 'REFUSEE' ? texte(motif, 'Motif du refus', 3, 500) : null;
  const { demande, compte, traitee } = await depot.decider(id, admin.id, decision, raison, decision === 'ACCEPTEE' ? await hacheInutilisable() : null);
  if (!demande) throw new ErreurApi(404, 'Demande introuvable');
  if (!traitee) throw new ErreurApi(409, 'Cette demande a déjà été traitée');

  if (decision === 'REFUSEE') {
    await envoyerCourriel({
      a: demande.email,
      sujet: 'Votre demande de compte professeur',
      texte: 'Bonjour {pseudo},\n\nVotre demande de compte professeur n\'a pas été acceptée.\n\nMotif : {raison}\n\nVous pouvez déposer une nouvelle demande :\n{urlSite}/devenir-professeur',
      valeurs: { pseudo: demande.pseudo, raison, urlSite: config.urlSite },
    });
  } else if (compte.cree) {
    await envoyerActivation(compte.id, compte.pseudo, demande.email);
  } else {
    notifier([compte.id], 'COMPTE', { titre: 'Votre compte est maintenant un compte professeur', texte: 'Ouvrez votre espace professeur pour créer vos quiz.', lien: '/createur' });
    await envoyerCourriel({
      a: demande.email,
      sujet: 'Votre compte est maintenant un compte professeur',
      texte: 'Bonjour {pseudo},\n\nVotre demande est acceptée : votre compte a maintenant les droits de professeur (quiz, examens surveillés, sessions en direct).\n\nConnectez-vous avec votre mot de passe habituel :\n{urlSite}/connexion',
      valeurs: { pseudo: compte.pseudo, urlSite: config.urlSite },
    });
  }
  return depot.trouver(id);
}

// Le professeur n'a pas reçu ou a laissé expirer son lien : l'admin en renvoie un nouveau
export async function renvoyerActivation(id) {
  if (typeof id !== 'string' || !UUID.test(id)) throw new ErreurApi(400, 'Identifiant invalide');
  const demande = await depot.trouver(id);
  if (!demande) throw new ErreurApi(404, 'Demande introuvable');
  if (!demande.a_activer || !demande.actif) throw new ErreurApi(409, 'Ce compte est déjà activé, ou n’a pas besoin de l’être');
  await envoyerActivation(demande.utilisateur_id, demande.pseudo_compte, demande.email);
  return depot.trouver(id);
}
