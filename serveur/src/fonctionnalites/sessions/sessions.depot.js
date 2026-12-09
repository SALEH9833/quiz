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
            (SELECT count(*)::int FROM partie WHERE session_id = s.id) AS participants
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
    `SELECT s.id, s.code, s.ouverte, s.surveillee, s.appareils, s.creee_le, s.fermee_le,
            z.id AS quiz_id, z.titre, z.mode = 'EXAMEN' AS examen,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions
     FROM session s JOIN quiz z ON z.id = s.quiz_id
     WHERE s.id = $1 AND s.hote_id = $2`,
    [id, hoteId]
  );
  return rows[0] ?? null;
}

// Le tableau en direct : chaque participant, où il en est, son score et ses écarts
export async function participants(sessionId) {
  const { rows } = await requete(
    `SELECT p.id, p.participant AS nom, p.appareil, p.score, p.duree_secondes, p.commencee_le, p.terminee_le,
            p.exclue_le IS NOT NULL AS exclu,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id) AS repondues,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte) AS bonnes_reponses,
            COALESCE((SELECT json_agg(json_build_object('type', i.type, 'survenuLe', i.survenu_le) ORDER BY i.survenu_le)
                      FROM incident i WHERE i.partie_id = p.id), '[]') AS incidents
     FROM partie p
     WHERE p.session_id = $1
     ORDER BY p.score DESC, p.commencee_le`,
    [sessionId]
  );
  return rows;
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
