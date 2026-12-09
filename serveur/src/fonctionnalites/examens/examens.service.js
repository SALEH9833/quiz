import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './examens.depot.js';

const MINIMUM_QUESTIONS = 5;    // RG-03 : les mêmes règles qu'un quiz
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function identifiant(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(400, `${nom} : identifiant invalide`);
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
  if (!ajoute) throw new ErreurApi(409, `${eleve.pseudo} est déjà inscrit à cet examen`);
  return { id: eleve.id, pseudo: eleve.pseudo };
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
    throw new ErreurApi(409, `Il faut au moins ${MINIMUM_QUESTIONS} questions pour ouvrir l’examen (RG-03)`);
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
