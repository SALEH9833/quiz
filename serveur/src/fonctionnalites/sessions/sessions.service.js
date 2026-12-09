import { randomInt } from 'node:crypto';
import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './sessions.depot.js';

const APPAREILS = ['ORDINATEUR', 'TABLETTE', 'TELEPHONE'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function identifiant(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(400, `${nom} : identifiant invalide`);
  return valeur;
}

async function maSession(utilisateur, id) {
  identifiant(id, 'Session');
  const session = await depot.trouverSession(id, utilisateur.id);
  if (!session) throw new ErreurApi(404, 'Session introuvable');    // anti-IDOR : celle d'un autre « n'existe pas »
  return session;
}

// Lancer une session à partir d'un de SES quiz (même non publié, même un examen)
export async function lancer(utilisateur, { quizId, surveillee = false, appareils = APPAREILS } = {}) {
  identifiant(quizId, 'Quiz');
  if (typeof surveillee !== 'boolean') throw new ErreurApi(400, 'surveillee : true ou false');
  if (!Array.isArray(appareils) || appareils.length === 0 || appareils.some((a) => !APPAREILS.includes(a))) {
    throw new ErreurApi(400, `appareils : au moins un parmi ${APPAREILS.join(', ')}`);
  }
  const quiz = await depot.quizDeLHote(quizId, utilisateur.id);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');
  if (quiz.nombre_questions === 0) throw new ErreurApi(409, 'Ce quiz n’a encore aucune question');

  // Un code à 6 chiffres, impossible à deviner à l'avance ; on recommence s'il est déjà pris
  for (let essai = 0; essai < 10; essai++) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    try {
      return await depot.creerSession({ quizId, hoteId: utilisateur.id, code, surveillee, appareils: [...new Set(appareils)] });
    } catch (err) {
      if (err.code !== '23505') throw err;
    }
  }
  throw new ErreurApi(503, 'Impossible de créer un code : réessayez');
}

export function lister(utilisateur) {
  return depot.listerSessions(utilisateur.id);
}

function statut(p) {
  if (p.exclu) return 'EXCLU';
  return p.terminee_le ? 'TERMINE' : 'EN_COURS';
}

export async function obtenir(utilisateur, id) {
  const session = await maSession(utilisateur, id);
  const liste = await depot.participants(id);
  return { session, participants: liste.map((p) => ({ ...p, statut: statut(p) })) };
}

export async function fermer(utilisateur, id) {
  const session = await maSession(utilisateur, id);
  if (!session.ouverte) throw new ErreurApi(409, 'Cette session est déjà fermée');
  await depot.fermerSession(id);
}
