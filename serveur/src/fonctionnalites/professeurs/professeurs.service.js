import { config } from '../../config.js';
import { envoyerCourriel } from '../../courriel.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { preparerCompte, doublon } from '../comptes/comptes.service.js';
import * as depot from './professeurs.depot.js';

const STATUTS = ['EN_ATTENTE', 'ACCEPTEE', 'REFUSEE'];

function texte(valeur, nom, min, max) {
  const t = typeof valeur === 'string' ? valeur.trim() : '';
  if (t.length < min || t.length > max) throw new ErreurApi(400, `${nom} : ${min} à ${max} caractères`);
  return t;
}

// Les informations du professeur : les mêmes règles que la base
function validerDemande({ etablissement, matiere, message, lien } = {}) {
  const demande = {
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
    demande.lien = url.href;
  }
  return demande;
}

const deja = (err) => {
  if (err.code === '23505' && err.constraint === 'demande_professeur_une_en_attente') {
    throw new ErreurApi(409, 'Une demande est déjà en attente pour ce compte');
  }
  return doublon(err);
};

// Déposer une demande : un invité crée son compte en même temps, un joueur connecté la dépose pour son compte
export async function deposer(utilisateur, corps = {}) {
  const demande = validerDemande(corps);
  let resultat;
  if (utilisateur) {
    if (utilisateur.role !== 'JOUEUR') throw new ErreurApi(409, 'Votre compte a déjà les droits de professeur');
    resultat = { utilisateur, demande: await depot.creerDemande(utilisateur.id, demande).catch(deja), nouveauCompte: false };
  } else {
    const compte = await preparerCompte(corps);
    resultat = { ...(await depot.creerCompteEtDemande(compte, demande).catch(deja)), nouveauCompte: true };
  }
  await prevenirAdmins(resultat.utilisateur, demande);
  return resultat;
}

async function prevenirAdmins(utilisateur, { etablissement, matiere }) {
  const admins = await depot.courrielsAdmins();
  await Promise.all(admins.map((a) => envoyerCourriel({
    a,
    sujet: `Nouvelle demande de compte professeur : ${utilisateur.pseudo}`,
    texte: `${utilisateur.pseudo} (${utilisateur.email}) demande un compte professeur.\n\nÉtablissement : ${etablissement}\nMatière : ${matiere}\n\nPour accepter ou refuser :\n${config.urlSite}/admin/demandes`,
  })));
}

export function maDemande(utilisateur) {
  return depot.derniereDemande(utilisateur.id);
}

export function lister({ statut } = {}) {
  if (statut === 'TOUTES') return depot.lister(null);
  const choisi = statut ?? 'EN_ATTENTE';
  if (!STATUTS.includes(choisi)) throw new ErreurApi(400, 'statut : EN_ATTENTE, ACCEPTEE, REFUSEE ou TOUTES');
  return depot.lister(choisi);
}

export const nombreEnAttente = () => depot.nombreEnAttente();

export async function decider(admin, id, { decision, motif } = {}) {
  if (decision !== 'ACCEPTEE' && decision !== 'REFUSEE') throw new ErreurApi(400, 'decision : ACCEPTEE ou REFUSEE');
  const raison = decision === 'REFUSEE' ? texte(motif, 'Motif du refus', 3, 500) : null;
  const { demande, traitee } = await depot.decider(id, admin.id, decision, raison);
  if (!demande) throw new ErreurApi(404, 'Demande introuvable');
  if (!traitee) throw new ErreurApi(409, 'Cette demande a déjà été traitée');

  await envoyerCourriel(decision === 'ACCEPTEE' ? {
    a: demande.email,
    sujet: 'Votre compte professeur est activé',
    texte: `Bonjour ${demande.pseudo},\n\nVotre demande est acceptée : vous pouvez maintenant créer des quiz, des examens surveillés et des sessions en direct.\n\nConnectez-vous ici :\n${config.urlSite}/connexion`,
  } : {
    a: demande.email,
    sujet: 'Votre demande de compte professeur',
    texte: `Bonjour ${demande.pseudo},\n\nVotre demande de compte professeur n'a pas été acceptée.\n\nMotif : ${raison}\n\nVous pouvez déposer une nouvelle demande depuis votre espace :\n${config.urlSite}/devenir-professeur`,
  });
  return depot.derniereDemande(demande.utilisateur_id);
}
