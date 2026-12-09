import { requete, transaction } from '../../db.js';

export async function quizDeLHote(quizId, hoteId) {
  const { rows } = await requete(
    `SELECT z.id, z.titre, (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions
     FROM quiz z WHERE z.id = $1 AND z.createur_id = $2`,
    [quizId, hoteId]
  );
  return rows[0] ?? null;
}

// Le code est tiré au hasard par le service ; l'index unique refuse un code déjà pris par une session ouverte
export async function creerSession({ quizId, hoteId, code, surveillee, appareils }) {
  const { rows } = await requete(
    `INSERT INTO session (quiz_id, hote_id, code, surveillee, appareils)
     VALUES ($1, $2, $3, $4, $5::varchar(10)[]) RETURNING id, code`,
    [quizId, hoteId, code, surveillee, appareils]
  );
  return rows[0];
}

export async function listerSessions(hoteId) {
  const { rows } = await requete(
    `SELECT s.id, s.code, s.ouverte, s.surveillee, s.appareils, s.creee_le, s.fermee_le, z.titre,
            (SELECT count(*)::int FROM participant WHERE session_id = s.id) AS participants, s.lancee_le
     FROM session s JOIN quiz z ON z.id = s.quiz_id
     WHERE s.hote_id = $1
     ORDER BY s.creee_le DESC
     LIMIT 50`,
    [hoteId]
  );
  return rows;
}

export async function trouverSession(id, hoteId) {
  const { rows } = await requete(
    `SELECT s.id, s.code, s.ouverte, s.surveillee, s.appareils, s.creee_le, s.fermee_le, s.lancee_le,
            z.id AS quiz_id, z.titre, z.mode = 'EXAMEN' AS examen,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions
     FROM session s JOIN quiz z ON z.id = s.quiz_id
     WHERE s.id = $1 AND s.hote_id = $2`,
    [id, hoteId]
  );
  return rows[0] ?? null;
}

// Le tableau en direct : chaque participant (même s'il attend encore), où il en est, son score, ses écarts
export async function participants(sessionId) {
  const { rows } = await requete(
    `SELECT pa.id, pa.nom, pa.appareil, pa.avatar, pa.rejoint_le, pa.partie_id,
            CASE WHEN pa.reaction_le > now() - interval '4 seconds' THEN pa.reaction END AS reaction,
            CASE WHEN pa.reaction_le > now() - interval '4 seconds' THEN pa.reaction_le END AS reaction_le,
            p.score, p.duree_secondes, p.commencee_le, p.terminee_le,
            COALESCE(p.exclue_le IS NOT NULL, false) AS exclu,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id) AS repondues,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte) AS bonnes_reponses,
            COALESCE((SELECT json_agg(json_build_object('type', i.type, 'survenuLe', i.survenu_le, 'exclusion', i.exclusion) ORDER BY i.survenu_le)
                      FROM incident i WHERE i.partie_id = p.id), '[]') AS incidents
     FROM participant pa
     LEFT JOIN partie p ON p.id = pa.partie_id
     WHERE pa.session_id = $1
     ORDER BY p.id IS NULL, p.exclue_le IS NOT NULL, p.score DESC NULLS LAST, p.duree_secondes NULLS LAST, pa.rejoint_le`,
    [sessionId]
  );
  return rows;
}

// Lancer le test : les participants en salle d'attente peuvent commencer
export async function lancerTest(id) {
  const { rowCount } = await requete(
    'UPDATE session SET lancee_le = now() WHERE id = $1 AND ouverte AND lancee_le IS NULL', [id]
  );
  return rowCount > 0;
}

// Retirer un participant qui n'a pas encore commencé (doublon, intrus…)
export async function retirerParticipant(sessionId, participantId) {
  const { rowCount } = await requete(
    'DELETE FROM participant WHERE id = $1 AND session_id = $2 AND partie_id IS NULL', [participantId, sessionId]
  );
  return rowCount > 0;
}

// Fermer : plus personne ne rejoint, les parties en cours s'arrêtent avec le score du moment
export async function fermerSession(id) {
  await transaction(async (c) => {
    await c.query('UPDATE session SET ouverte = false, fermee_le = now() WHERE id = $1 AND ouverte', [id]);
    await c.query(
      `UPDATE partie SET terminee_le = now(), question_envoyee_le = NULL,
         duree_secondes = EXTRACT(EPOCH FROM (now() - commencee_le))::int
       WHERE session_id = $1 AND terminee_le IS NULL`,
      [id]
    );
  });
}

// Effacer l'historique : une session terminée (ses participants et leurs parties partent avec elle)
export async function supprimerSession(id, hoteId) {
  const { rowCount } = await requete('DELETE FROM session WHERE id = $1 AND hote_id = $2 AND NOT ouverte', [id, hoteId]);
  return rowCount > 0;
}
export async function supprimerSessionsTerminees(hoteId) {
  const { rowCount } = await requete('DELETE FROM session WHERE hote_id = $1 AND NOT ouverte', [hoteId]);
  return rowCount;
}
