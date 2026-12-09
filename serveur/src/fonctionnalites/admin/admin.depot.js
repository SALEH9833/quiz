import { requete } from '../../db.js';

const COLONNES_QUIZ = `id, createur_id, categorie_id, titre, description, niveau,
  temps_par_question, statut, motif_refus, cree_le, publie_le`;

export async function listerQuiz(statut) {
  const { rows } = await requete(
    `SELECT q.id, q.titre, q.niveau, q.statut, q.cree_le, q.publie_le,
            u.pseudo AS createur, c.nom AS categorie,
            (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions
     FROM quiz q
     JOIN utilisateur u ON u.id = q.createur_id
     JOIN categorie c ON c.id = q.categorie_id
     WHERE $1::varchar IS NULL OR q.statut = $1
     ORDER BY q.cree_le`,
    [statut]
  );
  return rows;
}

export async function trouverQuiz(id) {
  const { rows } = await requete(
    `SELECT ${COLONNES_QUIZ},
            (SELECT count(*)::int FROM question WHERE quiz_id = $1) AS nombre_questions
     FROM quiz WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

// Vérifier ET changer dans la même requête : si un autre admin a agi entre-temps, rien n'est modifié
export async function changerStatut(id, statutsAutorises, nouveauStatut, motif) {
  const { rows } = await requete(
    `UPDATE quiz SET
       statut      = $3::varchar,
       motif_refus = CASE WHEN $3::varchar = 'REFUSE' THEN $4::text ELSE NULL END,
       publie_le   = CASE WHEN $3::varchar = 'PUBLIE' THEN now()
                          WHEN $3::varchar = 'BROUILLON' THEN NULL
                          ELSE publie_le END
     WHERE id = $1 AND statut = ANY($2::varchar[])
     RETURNING ${COLONNES_QUIZ}`,
    [id, statutsAutorises, nouveauStatut, motif]
  );
  return rows[0] ?? null;
}