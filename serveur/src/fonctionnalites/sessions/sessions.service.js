import { randomInt } from 'node:crypto';
import { ErreurApi } from '../../middlewares/erreurs.js';
import * as depot from './sessions.depot.js';
import * as direct from './direct.js';
import { trouverClasse as classeDuProfesseur } from '../classes/classes.depot.js';
import { notifier } from '../notifications/notifications.js';
import { requete } from '../../db.js';

const APPAREILS = ['ORDINATEUR', 'TABLETTE', 'TELEPHONE'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function identifiant(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(400, '{nom} : identifiant invalide', undefined, { nom });
  return valeur;
}

async function maSession(utilisateur, id) {
  identifiant(id, 'Session');
  const session = await depot.trouverSession(id, utilisateur.id);
  if (!session) throw new ErreurApi(404, 'Session introuvable');    // anti-IDOR : celle d'un autre « n'existe pas »
  return session;
}

// Lancer une session à partir d'un de SES quiz (même non publié, même un examen)
// Un, deux ou les trois types d'appareil
function appareilsChoisis(appareils) {
  const choisis = Array.isArray(appareils) ? [...new Set(appareils)] : [];
  if (choisis.length === 0 || choisis.some((a) => !APPAREILS.includes(a))) {
    throw new ErreurApi(400, 'appareils : au moins un parmi {v1}', undefined, { v1: APPAREILS.join(', ') });
  }
  return choisis;
}

// surveillee : plein écran obligatoire et exclusion ; avertissements : 0 (exclu au premier écart), 1 ou 2
// ordreAleatoire : true, chaque élève avance à son rythme ; false, la même question pour tous (en direct)
// melanger : à son rythme (et en devoir), l'ordre des questions est mélangé pour chaque élève ; sinon l'ordre du quiz
// pilote : en direct, le professeur passe lui-même de la correction au classement puis à la question suivante
// chrono : en piloté, la durée de chaque question (5 à 300 s, 10 par défaut), ou null pour aucun chrono
const CHRONO_PAR_DEFAUT = 10;
function chronoValide(chrono) {
  if (chrono !== null && (!Number.isInteger(chrono) || chrono < 5 || chrono > 300)) {
    throw new ErreurApi(400, 'chrono : un entier de 5 à 300 secondes, ou null (sans chrono)');
  }
  return chrono;
}

// Devoir à la maison : une date limite dans le futur (au plus un an), ou null (sans date limite)
const UN_AN = 366 * 24 * 3600 * 1000;
function echeanceValide(echeance, nom = 'echeance') {
  if (echeance === null) return null;
  const d = typeof echeance === 'string' ? new Date(echeance) : null;
  if (!d || Number.isNaN(d.getTime())) throw new ErreurApi(400, '{nom} : une date (ISO 8601) ou null (sans date limite)', undefined, { nom });
  if (d.getTime() <= Date.now()) throw new ErreurApi(400, 'La date limite doit être dans le futur');
  if (d.getTime() > Date.now() + UN_AN) throw new ErreurApi(400, 'La date limite : dans un an au plus');
  return d;
}

export async function lancer(utilisateur, { quizId, surveillee = false, appareils = APPAREILS, avertissements = 0, ordreAleatoire = true, pilote = false, sansCorrection = false, melanger = false, chrono = CHRONO_PAR_DEFAUT, retardataires = false, devoir = false, echeance = null, classeId = null } = {}) {
  chronoValide(chrono);
  if (typeof devoir !== 'boolean') throw new ErreurApi(400, 'devoir : true ou false');
  const limite = devoir ? echeanceValide(echeance) : null;
  // Un devoir se fait chez soi, chacun à son rythme : ni direct, ni salle d'attente, entrée libre
  if (devoir) { ordreAleatoire = true; pilote = false; retardataires = true; }
  // Un devoir de classe : seulement une de MES classes
  if (classeId !== null) {
    if (!devoir) throw new ErreurApi(400, 'Seul un devoir à la maison se donne à une classe');
    identifiant(classeId, 'Classe');
    if (!(await classeDuProfesseur(classeId, utilisateur.id))) throw new ErreurApi(404, 'Classe introuvable');
  }
  identifiant(quizId, 'Quiz');
  if (typeof surveillee !== 'boolean') throw new ErreurApi(400, 'surveillee : true ou false');
  if (typeof ordreAleatoire !== 'boolean') throw new ErreurApi(400, 'ordreAleatoire : true ou false');
  if (typeof pilote !== 'boolean') throw new ErreurApi(400, 'pilote : true ou false');
  if (typeof sansCorrection !== 'boolean') throw new ErreurApi(400, 'sansCorrection : true ou false');
  if (typeof melanger !== 'boolean') throw new ErreurApi(400, 'melanger : true ou false');
  if (typeof retardataires !== 'boolean') throw new ErreurApi(400, 'retardataires : true ou false');
  if (!Number.isInteger(avertissements) || avertissements < 0 || avertissements > 2) {
    throw new ErreurApi(400, 'avertissements : 0, 1 ou 2');
  }
  const choisis = appareilsChoisis(appareils);
  const quiz = await depot.quizDeLHote(quizId, utilisateur.id);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable');
  if (quiz.nombre_questions === 0) throw new ErreurApi(409, 'Ce quiz n’a encore aucune question');

  // Un code à 6 chiffres, impossible à deviner à l'avance ; on recommence s'il est déjà pris
  for (let essai = 0; essai < 10; essai++) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    try {
      const session = await depot.creerSession({
        quizId, hoteId: utilisateur.id, code, surveillee, appareils: choisis, avertissements: surveillee ? avertissements : 0, ordreAleatoire,
        pilote: !ordreAleatoire && pilote, chrono, retardataires, devoir, echeance: limite, classeId,
        sansCorrection: ordreAleatoire && sansCorrection,           // chacun à son rythme, sans correction
        melanger: ordreAleatoire && melanger,                       // à son rythme : ordre mélangé ou celui du quiz
      });
      // Un devoir pour la classe : chaque élève reçoit une notification
      if (devoir && classeId) {
        requete(`SELECT ce.eleve_id AS id, q.titre FROM classe_eleve ce, quiz q WHERE ce.classe_id = $1 AND q.id = $2`, [classeId, quizId])
          .then(({ rows }) => notifier(rows.map((x) => x.id), 'CLASSE', {
            titre: 'Nouveau devoir : {titre}', texte: 'À faire depuis « Mes devoirs ».', lien: '/profil/devoirs', valeurs: { titre: rows[0]?.titre ?? '' },
          })).catch(() => {});
      }
      return session;
    } catch (err) {
      if (err.code !== '23505') throw err;
    }
  }
  throw new ErreurApi(503, 'Impossible de créer un code : réessayez');
}

export async function lister(utilisateur) {
  await depot.fermerSessionsAbandonnees();
  return depot.listerSessions(utilisateur.id);
}

function statut(p) {
  if (p.acces === 'EN_ATTENTE') return 'DEMANDE';
  if (p.acces === 'REFUSE') return 'REFUSE';
  if (!p.partie_id) return 'ATTENTE';
  if (p.exclu) return 'EXCLU';
  return p.terminee_le ? 'TERMINE' : 'EN_COURS';
}

// La session : ATTENTE (salle d'attente) → EN_COURS (test lancé, éventuellement en pause) → TERMINEE
function etape(s) {
  if (!s.ouverte) return 'TERMINEE';
  return s.lancee_le ? 'EN_COURS' : 'ATTENTE';
}

// Une demande de retour : EN_ATTENTE, ACCEPTE ou REFUSE (null : aucune)
function retour(p) {
  if (!p.retour_demande_le) return null;
  return p.retour_decision ?? 'EN_ATTENTE';
}

// Deux noms qui désignent sans doute la même personne : « Amina », « amina2 », « Amina B. », « Âmina »
export function cleNom(nom) {
  return nom.normalize('NFD').replace(/[^\p{L}]/gu, '').toLowerCase();
}
function doublons(liste) {
  const cles = liste.map((p) => cleNom(p.nom));
  return liste.map((p, i) => cles.some((c, j) => j !== i && c.length >= 3 && cles[i].length >= 3
    && (c === cles[i] || c.startsWith(cles[i]) || cles[i].startsWith(c))));
}

export async function obtenir(utilisateur, id) {
  await depot.hoteVu(id);                          // la page du professeur est ouverte
  await maSession(utilisateur, id);
  await direct.avancer(id);                        // session en direct : l'étape suivante, si c'est l'heure
  const session = await maSession(utilisateur, id);
  const liste = await depot.participants(id);
  const suspects = doublons(liste);
  return {
    session: { ...session, etape: etape(session) },
    direct: session.ordre_aleatoire === false && session.lancee_le && session.ouverte
      ? await direct.etat(id, { pourHote: true }) : null,
    connectes: liste.filter((p) => p.en_ligne).length,
    participants: liste.map((p, i) => {
      const { retour_decision: _decision, retour_demande_le: demandeLe, ...reste } = p;
      return { ...reste, score: p.score ?? 0, statut: statut(p), doublon: suspects[i], retour: retour(p), retourDemandeLe: demandeLe };
    }),
  };
}

// +10 s (ou plus) pour tout le monde, autant de fois que nécessaire, pendant le test
export async function ajouterTemps(utilisateur, id, { secondes = 10 } = {}) {
  await maSession(utilisateur, id);
  if (!Number.isInteger(secondes) || secondes < 5 || secondes > 60) throw new ErreurApi(400, 'secondes : un entier de 5 à 60');
  const parties = await depot.ajouterTemps(id, secondes);
  if (parties === null) throw new ErreurApi(409, 'Le temps s’ajoute pendant le test seulement', 'PAS_EN_COURS');
  const s = await depot.trouverSession(id, utilisateur.id);
  return { ajoute: secondes, total: s.temps_ajoute, parties };
}

// Changer les appareils autorisés, tant que le test n'est pas lancé. Ceux qui sont déjà là avec un
// appareil qui n'est plus permis restent dans la salle, avertis : ils ne pourront pas commencer.
// Avant le lancement, le professeur peut encore changer les appareils et le déroulé, sans revenir en arrière
// Les retardataires (entrer après le lancement) : modifiable à tout moment tant que la session est ouverte
// Le chrono des questions pilotées : modifiable pendant le test aussi (il compte dès la question suivante)
export async function modifier(utilisateur, id, { appareils, ordreAleatoire, pilote, sansCorrection, melanger, chrono, retardataires } = {}) {
  const session = await maSession(utilisateur, id);
  const reponse = {};
  if (chrono !== undefined) {
    chronoValide(chrono);
    if (!(await depot.changerChrono(id, chrono))) throw new ErreurApi(409, 'La session est terminée');
    reponse.chrono = chrono;
  }
  if (retardataires !== undefined) {
    if (typeof retardataires !== 'boolean') throw new ErreurApi(400, 'retardataires : true ou false');
    if (!(await depot.changerRetardataires(id, retardataires))) throw new ErreurApi(409, 'La session est terminée');
    reponse.retardataires = retardataires;
  }
  // D'abord vérifier ce qui est envoyé (400), ensuite si c'est encore possible (409)
  const choisis = appareils !== undefined ? appareilsChoisis(appareils) : null;
  if ((ordreAleatoire !== undefined && typeof ordreAleatoire !== 'boolean') || (pilote !== undefined && typeof pilote !== 'boolean')
      || (sansCorrection !== undefined && typeof sansCorrection !== 'boolean') || (melanger !== undefined && typeof melanger !== 'boolean')) {
    throw new ErreurApi(400, 'ordreAleatoire, pilote, sansCorrection et melanger : true ou false');
  }
  const changeDeroule = ordreAleatoire !== undefined || pilote !== undefined || sansCorrection !== undefined || melanger !== undefined;
  const avantLancement = appareils !== undefined || changeDeroule;
  if (avantLancement && (session.lancee_le || !session.ouverte)) throw new ErreurApi(409, 'Le test est déjà lancé', 'DEJA_LANCE');
  if (choisis) {
    if (!(await depot.changerAppareils(id, choisis))) throw new ErreurApi(409, 'Le test est déjà lancé', 'DEJA_LANCE');
    reponse.appareils = choisis;
  }
  if (changeDeroule) {
    const aleatoire = ordreAleatoire ?? session.ordre_aleatoire;
    const pil = pilote ?? session.pilote;
    const sans = aleatoire && (sansCorrection ?? session.sans_correction);
    const mel = aleatoire && (melanger ?? session.melanger);
    if (typeof aleatoire !== 'boolean' || typeof pil !== 'boolean') throw new ErreurApi(400, 'ordreAleatoire et pilote : true ou false');
    if (!(await depot.changerDeroule(id, aleatoire, !aleatoire && pil, sans, mel))) throw new ErreurApi(409, 'Le test est déjà lancé', 'DEJA_LANCE');
    Object.assign(reponse, { ordreAleatoire: aleatoire, pilote: !aleatoire && pil, sansCorrection: sans, melanger: mel });
  }
  if (Object.keys(reponse).length === 0) throw new ErreurApi(400, 'Rien à modifier : appareils, ordreAleatoire, pilote, sansCorrection, melanger, chrono ou retardataires');
  return reponse;
}

// Un élève dont la connexion a lâché (téléphone éteint, réseau coupé, page fermée) : le professeur
// l'autorise à reprendre. Recharger ne compte pas comme un écart, et s'il a été exclu, il revient.
export async function autoriserReprise(utilisateur, id, participantId) {
  await maSession(utilisateur, id);
  identifiant(participantId, 'Participant');
  if (!(await depot.autoriserReprise(id, participantId))) {
    throw new ErreurApi(409, 'Cet élève n’a pas de test en cours ou interrompu', 'PAS_DE_REPRISE');
  }
}

export async function pause(utilisateur, id, enPause) {
  await maSession(utilisateur, id);
  const fait = enPause ? await depot.mettreEnPause(id) : await depot.reprendre(id);
  if (!fait) throw new ErreurApi(409, enPause ? 'Pas de pause possible : test non lancé, déjà en pause ou terminé' : 'La session n’est pas en pause');
}

export async function deciderRetour(utilisateur, id, participantId, { decision } = {}) {
  await maSession(utilisateur, id);
  identifiant(participantId, 'Participant');
  if (!['ACCEPTE', 'REFUSE'].includes(decision)) throw new ErreurApi(400, 'decision : ACCEPTE ou REFUSE');
  if (!(await depot.deciderRetour(id, participantId, decision))) {
    throw new ErreurApi(409, 'Aucune demande de retour en attente pour ce participant');
  }
}

export async function deciderAcces(utilisateur, id, participantId, { decision } = {}) {
  await maSession(utilisateur, id);
  identifiant(participantId, 'Participant');
  if (!['ACCEPTE', 'REFUSE'].includes(decision)) throw new ErreurApi(400, 'decision : ACCEPTE ou REFUSE');
  if (!(await depot.deciderAcces(id, participantId, decision))) {
    throw new ErreurApi(409, 'Aucune demande d’accès en attente pour ce participant');
  }
}

// Devoir : prolonger (ou avancer) la date limite de toute la classe, ou la retirer (null)
export async function changerEcheance(utilisateur, id, { echeance } = {}) {
  const session = await maSession(utilisateur, id);
  if (!session.devoir) throw new ErreurApi(409, 'Seul un devoir à la maison a une date limite', 'PAS_UN_DEVOIR');
  if (echeance === undefined) throw new ErreurApi(400, 'echeance : une date ou null');
  const limite = echeanceValide(echeance);
  if (!(await depot.changerEcheance(id, limite))) throw new ErreurApi(409, 'Le devoir est fermé');
  return { echeance: limite };
}

// Devoir : une date limite à part pour un élève (malade, absent…) ; null : la même que la classe
export async function changerEcheanceEleve(utilisateur, id, participantId, { echeance } = {}) {
  const session = await maSession(utilisateur, id);
  identifiant(participantId, 'Participant');
  if (!session.devoir) throw new ErreurApi(409, 'Seul un devoir à la maison a une date limite', 'PAS_UN_DEVOIR');
  if (echeance === undefined) throw new ErreurApi(400, 'echeance : une date ou null');
  const limite = echeanceValide(echeance);
  if (!(await depot.changerEcheanceParticipant(id, participantId, limite))) {
    throw new ErreurApi(404, 'Participant introuvable, ou devoir fermé');
  }
  return { echeance: limite };
}

export async function lancerTest(utilisateur, id) {
  await maSession(utilisateur, id);
  if (!(await depot.lancerTest(id))) throw new ErreurApi(409, 'Le test est déjà lancé, ou la session est terminée');
  await direct.avancer(id, { toutDeSuite: true });     // session en direct : la première question commence
}

// Session en direct : passer tout de suite à l'étape suivante (la réponse, ou la question suivante)
export async function suivante(utilisateur, id, { sauterClassement = false } = {}) {
  await maSession(utilisateur, id);
  const resultat = await direct.forcer(id, { sauter: sauterClassement === true });
  if (resultat === 'EN_PAUSE') throw new ErreurApi(409, 'Reprenez d’abord le test', 'EN_PAUSE');
  if (resultat !== 'OK') throw new ErreurApi(409, 'Aucune question en direct en cours', 'PAS_EN_COURS');
}

export async function retirerParticipant(utilisateur, id, participantId) {
  await maSession(utilisateur, id);
  identifiant(participantId, 'Participant');
  if (!(await depot.retirerParticipant(id, participantId))) {
    throw new ErreurApi(409, 'Impossible : ce participant a déjà commencé le test (ou n’est plus dans la session)');
  }
}

export async function fermer(utilisateur, id) {
  const session = await maSession(utilisateur, id);
  if (!session.ouverte) throw new ErreurApi(409, 'Cette session est déjà fermée');
  await depot.fermerSession(id);
}

// Effacer de l'historique une session terminée (une session ouverte doit d'abord être terminée)
export async function supprimer(utilisateur, id) {
  const session = await maSession(utilisateur, id);
  if (session.ouverte) throw new ErreurApi(409, 'Terminez d’abord la session', 'OUVERTE');
  await depot.supprimerSession(id, utilisateur.id);
}
export async function viderHistorique(utilisateur) {
  return { supprimees: await depot.supprimerSessionsTerminees(utilisateur.id) };
}
