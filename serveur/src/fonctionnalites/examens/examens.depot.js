import { requete, transaction } from '../../db.js';
import { pointsObtenus, pointsTotal } from '../bareme.js';

// ---------- Côté professeur ----------

export async function listerExamensDuCreateur(createurId) {
  const { rows } = await requete(
    `SELECT z.id, z.titre, z.statut, z.publie_le, COALESCE(c.nom, 'Sans catégorie') AS categorie,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions,
            (SELECT count(*)::int FROM examen_eleve WHERE quiz_id = z.id) AS nombre_eleves,
            (SELECT count(DISTINCT joueur_id)::int FROM partie
              WHERE quiz_id = z.id AND terminee_le IS NOT NULL AND exclue_le IS NULL) AS termines,
            (SELECT count(*)::int FROM partie WHERE quiz_id = z.id AND exclue_le IS NOT NULL) AS exclusions,
            (SELECT count(*)::int FROM incident i JOIN partie p ON p.id = i.partie_id
              WHERE p.quiz_id = z.id AND NOT i.vu) AS incidents_non_vus
     FROM quiz z LEFT JOIN categorie c ON c.id = z.categorie_id
     WHERE z.createur_id = $1 AND z.mode = 'EXAMEN'
     ORDER BY z.cree_le DESC`,
    [createurId]
  );
  return rows;
}

export async function trouverExamenDuCreateur(id, createurId) {
  const { rows } = await requete(
    `SELECT z.id, z.titre, z.statut, (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = z.id) AS duree_totale, COALESCE(c.nom, 'Sans catégorie') AS categorie,
            z.code_invitation, z.code_expire_le,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions
     FROM quiz z LEFT JOIN categorie c ON c.id = z.categorie_id
     WHERE z.id = $1 AND z.createur_id = $2 AND z.mode = 'EXAMEN'`,
    [id, createurId]
  );
  return rows[0] ?? null;
}

// Chaque élève : sa dernière partie (score, fin, exclusion) et tous ses incidents sur cet examen.
// Jamais l'e-mail : le pseudo suffit au professeur.
export async function elevesDeLExamen(quizId) {
  const { rows } = await requete(
    `SELECT u.id, u.pseudo, e.tentatives, e.ajoute_le,
            (SELECT count(*)::int FROM partie WHERE quiz_id = $1 AND joueur_id = u.id) AS tentatives_utilisees,
            d.id AS partie_id, d.score, d.duree_secondes, d.commencee_le, d.terminee_le, d.exclue_le,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = d.id AND correcte) AS bonnes_reponses,
            (SELECT count(*)::int FROM question WHERE quiz_id = $1 AND type <> 'SONDAGE') AS nombre_questions,
            ${pointsObtenus('d')}, ${pointsTotal('$1')},
            COALESCE((SELECT json_agg(json_build_object('type', i.type, 'survenuLe', i.survenu_le, 'vu', i.vu)
                                      ORDER BY i.survenu_le)
                      FROM incident i JOIN partie p ON p.id = i.partie_id
                      WHERE p.quiz_id = $1 AND p.joueur_id = u.id), '[]') AS incidents
     FROM examen_eleve e
     JOIN utilisateur u ON u.id = e.eleve_id
     LEFT JOIN LATERAL (
       SELECT * FROM partie WHERE quiz_id = $1 AND joueur_id = u.id ORDER BY commencee_le DESC LIMIT 1
     ) d ON true
     WHERE e.quiz_id = $1
     ORDER BY u.pseudo`,
    [quizId]
  );
  return rows;
}

// Un compte élève : un joueur actif, retrouvé par son pseudo ou son e-mail
export async function trouverEleve(identifiant) {
  const { rows } = await requete(
    `SELECT id, pseudo, email, langue FROM utilisateur
     WHERE actif AND role = 'JOUEUR' AND (lower(pseudo) = lower($1) OR lower(email) = lower($1))`,
    [identifiant]
  );
  return rows[0] ?? null;
}

export async function inscrireEleve(quizId, eleveId) {
  const { rowCount } = await requete(
    'INSERT INTO examen_eleve (quiz_id, eleve_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [quizId, eleveId]
  );
  return rowCount > 0;
}

// Inscrire toute une classe : ses élèves actifs ; renvoie ceux qui viennent d'être inscrits (pour les prévenir)
export async function inscrireClasse(quizId, classeId) {
  const { rows } = await requete(
    `INSERT INTO examen_eleve (quiz_id, eleve_id)
     SELECT $1, ce.eleve_id FROM classe_eleve ce JOIN utilisateur u ON u.id = ce.eleve_id
     WHERE ce.classe_id = $2 AND u.actif AND u.role = 'JOUEUR'
     ON CONFLICT DO NOTHING
     RETURNING eleve_id`,
    [quizId, classeId]
  );
  if (rows.length === 0) return [];
  const { rows: eleves } = await requete('SELECT id, pseudo, email, langue FROM utilisateur WHERE id = ANY($1::uuid[])', [rows.map((r) => r.eleve_id)]);
  return eleves;
}

// On ne retire qu'un élève qui n'a pas encore commencé
export async function retirerEleve(quizId, eleveId) {
  const { rowCount } = await requete(
    `DELETE FROM examen_eleve e WHERE quiz_id = $1 AND eleve_id = $2
       AND NOT EXISTS (SELECT 1 FROM partie WHERE quiz_id = $1 AND joueur_id = $2)`,
    [quizId, eleveId]
  );
  return rowCount > 0;
}

export async function inscription(quizId, eleveId) {
  const { rows } = await requete(
    `SELECT e.tentatives,
            (SELECT count(*)::int FROM partie WHERE quiz_id = $1 AND joueur_id = $2) AS utilisees,
            (SELECT exclue_le IS NOT NULL FROM partie WHERE quiz_id = $1 AND joueur_id = $2
              ORDER BY commencee_le DESC LIMIT 1) AS derniere_exclue
     FROM examen_eleve e WHERE e.quiz_id = $1 AND e.eleve_id = $2`,
    [quizId, eleveId]
  );
  return rows[0] ?? null;
}

export async function accorderTentative(quizId, eleveId, total) {
  await requete('UPDATE examen_eleve SET tentatives = $3 WHERE quiz_id = $1 AND eleve_id = $2', [quizId, eleveId, total]);
}

export async function changerStatutExamen(id, statut) {
  return transaction(async (c) => {
    const { rows } = await c.query(
      `UPDATE quiz SET statut = $2::varchar, publie_le = CASE WHEN $2::varchar = 'PUBLIE' THEN now() ELSE publie_le END
       WHERE id = $1 RETURNING id, statut`,
      [id, statut]
    );
    // Fermer l'examen arrête les parties en cours : on garde le score du moment
    if (statut === 'ARCHIVE') {
      await c.query(
        `UPDATE partie SET terminee_le = now(), question_envoyee_le = NULL,
           duree_secondes = EXTRACT(EPOCH FROM (now() - commencee_le))::int
         WHERE quiz_id = $1 AND terminee_le IS NULL`,
        [id]
      );
    }
    return rows[0];
  });
}

export async function marquerIncidentsVus(quizId) {
  await requete(
    `UPDATE incident SET vu = true
     WHERE NOT vu AND partie_id IN (SELECT id FROM partie WHERE quiz_id = $1)`,
    [quizId]
  );
}

// ---------- Côté élève ----------

export async function examensDeLEleve(eleveId) {
  const { rows } = await requete(
    `SELECT z.id, z.titre, z.statut, (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = z.id) AS duree_totale, COALESCE(c.nom, 'Sans catégorie') AS categorie, u.pseudo AS professeur,
            e.tentatives,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions,
            (SELECT count(*)::int FROM partie WHERE quiz_id = z.id AND joueur_id = $1) AS tentatives_utilisees,
            d.id AS partie_id, d.score, d.terminee_le, d.exclue_le
     FROM examen_eleve e
     JOIN quiz z ON z.id = e.quiz_id AND z.mode = 'EXAMEN' AND z.statut IN ('PUBLIE', 'ARCHIVE')
     LEFT JOIN categorie c ON c.id = z.categorie_id
     JOIN utilisateur u ON u.id = z.createur_id
     LEFT JOIN LATERAL (
       SELECT id, score, terminee_le, exclue_le FROM partie
       WHERE quiz_id = z.id AND joueur_id = $1 ORDER BY commencee_le DESC LIMIT 1
     ) d ON true
     WHERE e.eleve_id = $1
     ORDER BY z.statut DESC, z.publie_le DESC`,
    [eleveId]
  );
  return rows;
}

// ---------- Invitations ----------

export async function changerInvitation(quizId, code, expireLe) {
  const { rows } = await requete(
    `UPDATE quiz SET code_invitation = $2, code_expire_le = $3 WHERE id = $1 RETURNING code_invitation, code_expire_le`,
    [quizId, code, expireLe]
  );
  return rows[0];
}

// Un code valable : examen pas fermé, code pas expiré
export async function examenParCode(code) {
  const { rows } = await requete(
    `SELECT z.id, z.titre, z.statut, u.pseudo AS professeur, z.code_expire_le,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions
     FROM quiz z JOIN utilisateur u ON u.id = z.createur_id
     WHERE z.code_invitation = $1 AND z.mode = 'EXAMEN' AND z.statut <> 'ARCHIVE'
       AND (z.code_expire_le IS NULL OR z.code_expire_le > now())`,
    [code]
  );
  return rows[0] ?? null;
}
