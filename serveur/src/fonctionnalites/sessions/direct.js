// Session en direct (« même ordre pour tous ») : toute la classe et le professeur sont sur la même question.
// Le déroulé avance tout seul, à chaque fois que quelqu'un interroge le serveur (professeur ou élève) :
//   QUESTION   : on répond ; fin quand le chrono est écoulé ou que tous les élèves ont répondu
//   CORRECTION : la bonne réponse et la répartition des choix, pendant CORRECTION_SECONDES
//   CLASSEMENT : le top 5, pendant CLASSEMENT_SECONDES, puis la question suivante (ou le podium final)
// Le professeur peut passer à l'étape suivante plus tôt, mettre en pause, ajouter du temps.
// Session « pilotée » (direct_pilote) : la correction et le classement restent jusqu'à ce que le professeur avance.
import { requete, transaction } from '../../db.js';
import { melanger } from '../../ordre.js';

export const CORRECTION_SECONDES = 5;
export const CLASSEMENT_SECONDES = 5;
const TOP = 5;

const ETAT = `SELECT s.id, s.ouverte, s.lancee_le, s.ordre_aleatoire, s.direct_pilote, s.quiz_id, s.en_pause_le,
                     s.direct_rang, s.direct_phase, s.direct_debut, s.direct_fin, now() AS maintenant,
                     (SELECT count(*)::int FROM question WHERE quiz_id = s.quiz_id) AS nombre
              FROM session s WHERE s.id = $1`;

async function lire(c, id, verrou = false) {
  const { rows } = await c.query(`${ETAT}${verrou ? ' FOR UPDATE' : ''}`, [id]);
  return rows[0] ?? null;
}

const secondesDepuis = (s, t) => (new Date(s.maintenant) - new Date(t)) / 1000;

// Piloté par le professeur : le chrono choisi par le professeur (10 s par défaut, le même pour toutes les
// questions), ou pas de chrono du tout (direct_fin vide) : la question reste alors jusqu'à ce que toute
// la classe ait répondu ou que le professeur affiche la réponse
async function commencerQuestion(c, s, rang) {
  await c.query(
    `UPDATE session SET direct_rang = $2::smallint, direct_phase = 'QUESTION', direct_debut = now(),
            direct_fin = CASE
              WHEN direct_pilote AND direct_chrono IS NULL THEN NULL
              WHEN direct_pilote THEN now() + make_interval(secs => direct_chrono)
              ELSE now() + make_interval(secs => (SELECT temps FROM question WHERE quiz_id = session.quiz_id AND ordre = $2::int)) END
     WHERE id = $1`,
    [s.id, rang]
  );
}

// Fin de la question : ceux qui n'ont pas répondu ont 0 point pour elle
async function cloreQuestion(c, s) {
  await c.query(
    `INSERT INTO reponse_jouee (partie_id, question_id, temps_restant, correcte, points)
     SELECT p.id, q.id, 0, false, 0
     FROM partie p JOIN question q ON q.quiz_id = p.quiz_id AND q.ordre = $2
     WHERE p.session_id = $1 AND p.terminee_le IS NULL AND p.exclue_le IS NULL
     ON CONFLICT (partie_id, question_id) DO NOTHING`,
    [s.id, s.direct_rang]
  );
  await c.query(`UPDATE session SET direct_phase = 'CORRECTION', direct_debut = now() WHERE id = $1`, [s.id]);
}

async function passerAuClassement(c, s) {
  await c.query(`UPDATE session SET direct_phase = 'CLASSEMENT', direct_debut = now() WHERE id = $1`, [s.id]);
}

// Dernière question passée : la session se ferme, chacun garde son score (le podium s'affiche)
async function terminer(c, s) {
  await c.query('UPDATE session SET ouverte = false, fermee_le = now(), en_pause_le = NULL WHERE id = $1', [s.id]);
  await c.query(
    `UPDATE partie SET terminee_le = now(), question_envoyee_le = NULL,
       duree_secondes = EXTRACT(EPOCH FROM (now() - commencee_le))::int
     WHERE session_id = $1 AND terminee_le IS NULL`,
    [s.id]
  );
}

async function suivanteOuFin(c, s) {
  if (s.direct_rang < s.nombre) await commencerQuestion(c, s, s.direct_rang + 1);
  else await terminer(c, s);
}

// Tous les élèves en cours (ni exclus, ni partis) ont répondu à la question en cours
async function tousOntRepondu(c, s) {
  const { rows: [r] } = await c.query(
    `SELECT count(*)::int AS actifs, count(rj.id)::int AS repondus
     FROM partie p
     JOIN question q ON q.quiz_id = p.quiz_id AND q.ordre = $2
     LEFT JOIN reponse_jouee rj ON rj.partie_id = p.id AND rj.question_id = q.id
     WHERE p.session_id = $1 AND p.terminee_le IS NULL AND p.exclue_le IS NULL`,
    [s.id, s.direct_rang]
  );
  return r.actifs > 0 && r.repondus === r.actifs;
}

const enDirect = (s) => s && s.ouverte && s.ordre_aleatoire === false && s.lancee_le && !s.en_pause_le;

// Fait avancer le déroulé si c'est l'heure (plusieurs étapes d'un coup si personne n'a interrogé depuis longtemps)
export async function avancer(sessionId) {
  return transaction(async (c) => {
    for (let i = 0; i < 6; i++) {
      const s = await lire(c, sessionId, true);
      if (!enDirect(s)) return;
      if (!s.direct_phase) await commencerQuestion(c, s, 1);
      else if (s.direct_phase === 'QUESTION') {
        const chronoFini = s.direct_fin !== null && new Date(s.maintenant) >= new Date(s.direct_fin);
        if (!chronoFini && !(await tousOntRepondu(c, s))) return;
        await cloreQuestion(c, s);
      } else if (s.direct_pilote) {
        return;                                        // piloté : la suite attend le professeur
      } else if (s.direct_phase === 'CORRECTION') {
        if (secondesDepuis(s, s.direct_debut) < CORRECTION_SECONDES) return;
        await passerAuClassement(c, s);
      } else {
        if (secondesDepuis(s, s.direct_debut) < CLASSEMENT_SECONDES) return;
        await suivanteOuFin(c, s);
      }
    }
  });
}

// Le professeur passe à l'étape suivante sans attendre : la réponse tout de suite, ou la question suivante
// sauter : en piloté, depuis la correction, aller directement à la question suivante (sans classement)
export async function forcer(sessionId, { sauter = false } = {}) {
  return transaction(async (c) => {
    const s = await lire(c, sessionId, true);
    if (!s || !s.ouverte || s.ordre_aleatoire !== false || !s.direct_phase) return 'PAS_EN_COURS';
    if (s.en_pause_le) return 'EN_PAUSE';
    if (s.direct_phase === 'QUESTION') await cloreQuestion(c, s);
    else if (s.direct_phase === 'CORRECTION' && s.direct_pilote && !sauter) await passerAuClassement(c, s);   // piloté : étape par étape
    else await suivanteOuFin(c, s);
    return 'OK';
  });
}

// Ce que voit la salle. pourHote : le professeur ; partieId : un élève (ses choix, ses points, son rang)
export async function etat(sessionId, { pourHote = false, partieId = null } = {}) {
  const { rows: [s] } = await requete(
    `SELECT s.direct_rang, s.direct_phase, s.en_pause_le IS NOT NULL AS pause, s.ouverte, s.direct_pilote,
            COALESCE(GREATEST(0, EXTRACT(EPOCH FROM (s.direct_fin - COALESCE(s.en_pause_le, now())))), 0) AS restant,
            GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(s.en_pause_le, now()) - s.direct_debut))) AS depuis,
            (SELECT count(*)::int FROM question WHERE quiz_id = s.quiz_id) AS nombre,
            q.id AS question_id, q.enonce, q.type, q.image, q.extrait_code, q.explication, CASE WHEN s.direct_pilote AND s.direct_chrono IS NOT NULL THEN s.direct_chrono ELSE q.temps END AS temps, q.marge::float8 AS marge, s.direct_chrono
     FROM session s LEFT JOIN question q ON q.quiz_id = s.quiz_id AND q.ordre = s.direct_rang
     WHERE s.id = $1`,
    [sessionId]
  );
  if (!s || !s.direct_phase || !s.question_id) return null;
  const phase = s.direct_phase;
  const devoile = phase !== 'QUESTION';

  const { rows: reponses } = await requete(
    `SELECT r.id, r.texte, r.est_correcte,
            (SELECT count(*)::int FROM reponse_choisie rc
               JOIN reponse_jouee rj ON rj.id = rc.reponse_jouee_id
               JOIN partie p ON p.id = rj.partie_id
             WHERE rc.reponse_id = r.id AND p.session_id = $2) AS choisie_par
     FROM reponse r WHERE r.question_id = $1 ORDER BY r.rang NULLS LAST, r.id`,
    [s.question_id, sessionId]
  );
  const { rows: [compte] } = await requete(
    `SELECT count(*) FILTER (WHERE p.terminee_le IS NULL AND p.exclue_le IS NULL)::int AS actifs,
            count(*) FILTER (WHERE rj.texte_saisi IS NOT NULL
                               OR EXISTS (SELECT 1 FROM reponse_choisie rc WHERE rc.reponse_jouee_id = rj.id))::int AS repondus,
            count(*) FILTER (WHERE rj.correcte)::int AS justes
     FROM partie p
     LEFT JOIN reponse_jouee rj ON rj.partie_id = p.id AND rj.question_id = $2
     WHERE p.session_id = $1`,
    [sessionId, s.question_id]
  );

  const vue = {
    phase,
    pause: s.pause,
    rang: s.direct_rang,
    nombre: s.nombre,
    derniere: s.direct_rang === s.nombre,
    temps: s.temps,
    tempsRestant: phase === 'QUESTION' ? Math.ceil(Number(s.restant)) : 0,
    // le temps qui reste avant l'étape suivante (correction puis classement)
    pilote: s.direct_pilote,
    chrono: s.direct_pilote ? s.direct_chrono : null,   // piloté : secondes par question, ou null (sans chrono)
    prochaineEtape: s.direct_pilote ? null : phase === 'CORRECTION' ? Math.max(0, Math.ceil(CORRECTION_SECONDES - Number(s.depuis)))
      : phase === 'CLASSEMENT' ? Math.max(0, Math.ceil(CLASSEMENT_SECONDES - Number(s.depuis))) : null,
    repondus: compte.repondus,
    ...(devoile ? { justes: compte.justes } : {}),
    actifs: compte.actifs,
    question: {
      id: s.question_id, enonce: s.enonce, type: s.type, image: s.image, extraitCode: s.extrait_code,
      explication: devoile ? s.explication : null,
      ...(s.type === 'NUMERIQUE' && devoile ? { marge: s.marge } : {}),
      // Réponse courte et numérique : la bonne réponse reste cachée tant que la question tourne
      reponses: (['REPONSE_COURTE', 'NUMERIQUE', 'TROUS'].includes(s.type) && !devoile ? []
        // Remettre dans l'ordre : mélangé pendant la question (le même mélange à chaque rafraîchissement)
        : s.type === 'ORDRE' && !devoile ? melanger(reponses, `${sessionId}:${s.question_id}`) : reponses).map((r) => ({
        id: r.id,
        texte: r.texte,
        ...(devoile ? { estCorrecte: r.est_correcte, choisiePar: r.choisie_par } : {}),
      })),
    },
  };

  const voitClassement = pourHote || phase === 'CLASSEMENT';
  if (voitClassement) {
    const { rows } = await requete(
      `SELECT pa.nom, pa.avatar, p.score, p.id = $2 AS moi
       FROM participant pa JOIN partie p ON p.id = pa.partie_id
       WHERE pa.session_id = $1 AND p.exclue_le IS NULL
       ORDER BY p.score DESC, pa.rejoint_le`,
      [sessionId, partieId]
    );
    vue.classement = rows.slice(0, TOP).map((r, i) => ({ rang: i + 1, nom: r.nom, avatar: r.avatar, score: r.score, moi: r.moi }));
    const i = rows.findIndex((r) => r.moi);
    if (i >= 0) vue.monRang = i + 1;
  }

  if (partieId) {
    const { rows: [m] } = await requete(
      `SELECT p.score, rj.correcte, rj.points, rj.texte_saisi,
              COALESCE((SELECT json_agg(rc.reponse_id ORDER BY rc.position) FROM reponse_choisie rc WHERE rc.reponse_jouee_id = rj.id), '[]') AS choix,
              rj.id IS NOT NULL AS a_repondu
       FROM partie p LEFT JOIN reponse_jouee rj ON rj.partie_id = p.id AND rj.question_id = $2
       WHERE p.id = $1`,
      [partieId, s.question_id]
    );
    vue.moi = {
      score: m?.score ?? 0,
      aRepondu: Boolean(m?.a_repondu) && (m.choix.length > 0 || m.texte_saisi !== null),
      choix: m?.choix ?? [],
      texte: m?.texte_saisi ?? null,
      ...(devoile ? { correcte: s.type === 'SONDAGE' ? null : Boolean(m?.correcte), points: m?.points ?? 0 } : {}),
    };
  }
  return vue;
}

// La question en cours, pour vérifier une réponse d'élève (dans la transaction de la réponse)
export async function questionEnCours(c, sessionId) {
  const { rows } = await c.query(
    `SELECT s.direct_phase, s.en_pause_le, q.id AS question_id, CASE WHEN s.direct_pilote AND s.direct_chrono IS NOT NULL THEN s.direct_chrono ELSE q.temps END AS temps, q.type, s.direct_pilote AS pilote,
            -- Piloté (pas de chrono) : le temps qui reste se compte depuis le début de la question, pour le bonus
            -- de rapidité ; il ne descend pas sous 0 et la réponse n'est jamais hors temps
            CASE WHEN s.direct_fin IS NULL
              THEN GREATEST(0, q.temps - EXTRACT(EPOCH FROM (COALESCE(s.en_pause_le, now()) - s.direct_debut)))
              ELSE EXTRACT(EPOCH FROM (s.direct_fin - COALESCE(s.en_pause_le, now()))) END AS restant
     FROM session s LEFT JOIN question q ON q.quiz_id = s.quiz_id AND q.ordre = s.direct_rang
     WHERE s.id = $1`,
    [sessionId]
  );
  return rows[0] ?? null;
}

// Un élève qui arrive en cours de route : 0 point aux questions déjà passées
export async function rattraper(c, sessionId, partieId) {
  await c.query(
    `INSERT INTO reponse_jouee (partie_id, question_id, temps_restant, correcte, points)
     SELECT $2, q.id, 0, false, 0
     FROM session s JOIN question q ON q.quiz_id = s.quiz_id
     WHERE s.id = $1 AND s.direct_rang IS NOT NULL
       AND (q.ordre < s.direct_rang OR (q.ordre = s.direct_rang AND s.direct_phase <> 'QUESTION'))
     ON CONFLICT (partie_id, question_id) DO NOTHING`,
    [sessionId, partieId]
  );
}
