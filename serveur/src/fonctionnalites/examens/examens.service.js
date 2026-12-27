import { randomInt } from 'node:crypto';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { config } from '../../config.js';
import { envoyerCourriel } from '../../courriel.js';
import * as depot from './examens.depot.js';
import { trouverClasse as classeDuProfesseur } from '../classes/classes.depot.js';
import { notifier } from '../notifications/notifications.js';

const MINIMUM_QUESTIONS = 5;    // RG-03 : les mêmes règles qu'un quiz
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function identifiant(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(400, '{nom} : identifiant invalide', undefined, { nom });
  return valeur;
}

// L'examen doit appartenir au professeur connecté : sinon 404 (anti-IDOR)
async function monExamen(utilisateur, id) {
  identifiant(id, 'Examen');
  const examen = await depot.trouverExamenDuCreateur(id, utilisateur.id);
  if (!examen) throw new ErreurApi(404, 'Examen introuvable');
  return examen;
}

// La situation d'un élève, en un mot
function statutEleve(e) {
  if (!e.partie_id) return 'A_PASSER';
  if (e.exclue_le) return 'EXCLU';
  if (!e.terminee_le) return 'EN_COURS';
  return 'TERMINE';
}

export function listerMesExamens(utilisateur) {
  return depot.listerExamensDuCreateur(utilisateur.id);
}

export async function obtenirExamen(utilisateur, id) {
  const examen = await monExamen(utilisateur, id);
  const eleves = await depot.elevesDeLExamen(id);
  return {
    examen,
    eleves: eleves.map((e) => ({ ...e, statut: statutEleve(e) })),
  };
}

export async function ajouterEleve(utilisateur, id, { identifiant: saisie } = {}) {
  const examen = await monExamen(utilisateur, id);
  if (examen.statut === 'ARCHIVE') throw new ErreurApi(409, 'Cet examen est fermé');
  const texte = typeof saisie === 'string' ? saisie.trim() : '';
  if (texte.length < 3 || texte.length > 255) throw new ErreurApi(400, 'Indiquez le pseudo ou l’e-mail de l’élève');
  const eleve = await depot.trouverEleve(texte);
  if (!eleve) throw new ErreurApi(404, 'Aucun compte joueur actif ne correspond à ce pseudo ou cet e-mail');
  const ajoute = await depot.inscrireEleve(id, eleve.id);
  if (!ajoute) throw new ErreurApi(409, '{pseudo} est déjà inscrit à cet examen', undefined, { pseudo: eleve.pseudo });
  // L'élève est prévenu par e-mail et par notification (sans attendre : l'envoi ne retarde pas le professeur)
  notifier([eleve.id], 'EXAMEN', { titre: 'Nouvel examen : {titre}', texte: '{pseudo} vous a inscrit à cet examen.', lien: '/profil/examens', valeurs: { titre: examen.titre, pseudo: utilisateur.pseudo } });
  envoyerCourriel({
    a: eleve.email,
    langue: eleve.langue,
    sujet: 'Examen : {titre}',
    texte: 'Bonjour {pseudo},\n\n{pseudo2} vous a inscrit à l\'examen « {titre} » ({nombre_questions} questions).\n\nRetrouvez-le dans « Mes examens » :\n{urlSite}/profil/examens\n\nL\'examen se passe en plein écran, sous surveillance : préparez-vous avant de commencer.',
      valeurs: { titre: examen.titre, pseudo: eleve.pseudo, pseudo2: utilisateur.pseudo, nombre_questions: examen.nombre_questions, urlSite: config.urlSite },
  }).catch(() => {});
  return { id: eleve.id, pseudo: eleve.pseudo };
}

// Inscrire toute une de mes classes à l'examen (les élèves déjà inscrits ne changent pas)
export async function ajouterClasse(utilisateur, id, { classeId } = {}) {
  const examen = await monExamen(utilisateur, id);
  if (examen.statut === 'ARCHIVE') throw new ErreurApi(409, 'Cet examen est fermé');
  identifiant(classeId, 'Classe');
  const classe = await classeDuProfesseur(classeId, utilisateur.id);
  if (!classe) throw new ErreurApi(404, 'Classe introuvable');
  const inscrits = await depot.inscrireClasse(id, classeId);
  notifier(inscrits.map((e) => e.id), 'EXAMEN', { titre: 'Nouvel examen : {titre}', texte: '{pseudo} vous a inscrit à cet examen.', lien: '/profil/examens', valeurs: { titre: examen.titre, pseudo: utilisateur.pseudo } });
  for (const eleve of inscrits) {
    envoyerCourriel({
      a: eleve.email,
      langue: eleve.langue,
      sujet: 'Examen : {titre}',
      texte: 'Bonjour {pseudo},\n\n{pseudo2} a inscrit votre classe « {nom} » à l\'examen « {titre} » ({nombre_questions} questions).\n\nRetrouvez-le dans « Mes examens » :\n{urlSite}/profil/examens\n\nL\'examen se passe en plein écran, sous surveillance : préparez-vous avant de commencer.',
      valeurs: { titre: examen.titre, pseudo: eleve.pseudo, pseudo2: utilisateur.pseudo, nom: classe.nom, nombre_questions: examen.nombre_questions, urlSite: config.urlSite },
    }).catch(() => {});
  }
  return { inscrits: inscrits.length };
}

export async function retirerEleve(utilisateur, id, eleveId) {
  await monExamen(utilisateur, id);
  identifiant(eleveId, 'Élève');
  const retire = await depot.retirerEleve(id, eleveId);
  if (!retire) throw new ErreurApi(409, 'Impossible : cet élève a déjà commencé l’examen (ou n’y est pas inscrit)');
}

// Après une exclusion, le professeur peut accorder une tentative de plus
export async function autoriserTentative(utilisateur, id, eleveId) {
  const examen = await monExamen(utilisateur, id);
  identifiant(eleveId, 'Élève');
  if (examen.statut !== 'PUBLIE') throw new ErreurApi(409, 'L’examen doit être ouvert');
  const i = await depot.inscription(id, eleveId);
  if (!i) throw new ErreurApi(404, 'Élève introuvable dans cet examen');
  if (!i.derniere_exclue) throw new ErreurApi(409, 'Seul un élève exclu peut recommencer');
  if (i.utilisees < i.tentatives) throw new ErreurApi(409, 'Cet élève a déjà une tentative disponible');
  await depot.accorderTentative(id, eleveId, i.utilisees + 1);
  return { tentatives: i.utilisees + 1 };
}

// Ouvrir : pas de validation par l'admin (l'examen n'est jamais public)
export async function ouvrir(utilisateur, id) {
  const examen = await monExamen(utilisateur, id);
  if (!['BROUILLON', 'ARCHIVE'].includes(examen.statut)) throw new ErreurApi(409, 'Cet examen est déjà ouvert');
  if (examen.nombre_questions < MINIMUM_QUESTIONS) {
    throw new ErreurApi(409, 'Il faut au moins {MINIMUM_QUESTIONS} questions pour ouvrir l’examen (RG-03)', undefined, { MINIMUM_QUESTIONS });
  }
  const { eleves } = await obtenirExamen(utilisateur, id);
  if (eleves.length === 0) throw new ErreurApi(409, 'Ajoutez au moins un élève avant d’ouvrir l’examen');
  return depot.changerStatutExamen(id, 'PUBLIE');
}

export async function fermer(utilisateur, id) {
  const examen = await monExamen(utilisateur, id);
  if (examen.statut !== 'PUBLIE') throw new ErreurApi(409, 'Cet examen n’est pas ouvert');
  return depot.changerStatutExamen(id, 'ARCHIVE');
}

export async function marquerVus(utilisateur, id) {
  await monExamen(utilisateur, id);
  await depot.marquerIncidentsVus(id);
}

// ---------- Côté élève ----------

export async function mesExamens(utilisateur) {
  const examens = await depot.examensDeLEleve(utilisateur.id);
  return examens.map(({ partie_id: partieId, exclue_le: exclueLe, terminee_le: termineeLe, ...e }) => {
    let statut = 'A_PASSER';
    if (e.statut === 'ARCHIVE') statut = 'FERME';
    if (partieId) statut = exclueLe ? 'EXCLU' : termineeLe ? 'TERMINE' : 'EN_COURS';
    // Exclu mais une nouvelle tentative accordée : il peut repasser l'examen
    if (statut === 'EXCLU' && e.statut === 'PUBLIE' && e.tentatives_utilisees < e.tentatives) statut = 'A_PASSER';
    return { ...e, partieId, statut, score: partieId && termineeLe ? e.score : null };
  });
}

export async function monExamenEleve(utilisateur, id) {
  identifiant(id, 'Examen');
  const examen = (await mesExamens(utilisateur)).find((e) => e.id === id);
  if (!examen) throw new ErreurApi(404, 'Examen introuvable');
  return examen;
}

// ---------- Invitations par code ----------
// 8 caractères sans ceux qu'on confond (0/O, 1/I/L) : facile à recopier depuis le tableau
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE = /^[A-Z2-9]{8}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Créer (ou remplacer) le code ; expireLe : AAAA-MM-JJ, valable jusqu'à la fin de ce jour (facultatif)
export async function creerInvitation(utilisateur, id, { expireLe = null } = {}) {
  const examen = await monExamen(utilisateur, id);
  if (examen.statut === 'ARCHIVE') throw new ErreurApi(409, 'Cet examen est fermé');
  let fin = null;
  if (expireLe !== null && expireLe !== '') {
    if (typeof expireLe !== 'string' || !DATE.test(expireLe) || Number.isNaN(Date.parse(`${expireLe}T00:00:00Z`))) {
      throw new ErreurApi(400, 'expireLe : une date AAAA-MM-JJ');
    }
    fin = new Date(Date.parse(`${expireLe}T23:59:59Z`));
    if (fin <= new Date()) throw new ErreurApi(400, 'La date d’expiration est déjà passée');
  }
  for (let essai = 0; essai < 10; essai++) {
    const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    try {
      const r = await depot.changerInvitation(id, code, fin);
      return { code: r.code_invitation, expireLe: r.code_expire_le };
    } catch (err) {
      if (err.code !== '23505') throw err;
    }
  }
  throw new ErreurApi(503, 'Impossible de créer un code : réessayez');
}

export async function desactiverInvitation(utilisateur, id) {
  await monExamen(utilisateur, id);
  await depot.changerInvitation(id, null, null);
}

function codeValide(code) {
  const propre = typeof code === 'string' ? code.trim().toUpperCase() : '';
  if (!CODE.test(propre)) throw new ErreurApi(404, 'Code d’invitation inconnu ou expiré');
  return propre;
}

// Ce que l'on voit avant de rejoindre (public : la page s'affiche avant la connexion)
export async function infosInvitation(code) {
  const examen = await depot.examenParCode(codeValide(code));
  if (!examen) throw new ErreurApi(404, 'Code d’invitation inconnu ou expiré');
  return {
    titre: examen.titre, professeur: examen.professeur, nombreQuestions: examen.nombre_questions,
    ouvert: examen.statut === 'PUBLIE', expireLe: examen.code_expire_le,
  };
}

// Rejoindre : l'élève connecté est inscrit à l'examen (déjà inscrit : rien ne change)
export async function rejoindreParCode(utilisateur, code) {
  const examen = await depot.examenParCode(codeValide(code));
  if (!examen) throw new ErreurApi(404, 'Code d’invitation inconnu ou expiré');
  const nouveau = await depot.inscrireEleve(examen.id, utilisateur.id);
  return { examenId: examen.id, titre: examen.titre, ouvert: examen.statut === 'PUBLIE', dejaInscrit: !nouveau };
}
