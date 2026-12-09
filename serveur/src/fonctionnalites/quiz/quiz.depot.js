import { requete, transaction } from '../../db.js';

const COLONNES_QUIZ = `id, createur_id, categorie_id, titre, description, niveau,
  temps_par_question, statut, motif_refus, cree_le, publie_le`;

export async function listerCategories() {
  const { rows } = await requete('SELECT id, nom FROM categorie ORDER BY nom');
  return rows;
}

export async function creerQuiz({ createurId, categorieId, titre, description, niveau, tempsParQuestion }) {
  const { rows } = await requete(
    `INSERT INTO quiz (createur_id, categorie_id, titre, description, niveau, temps_par_question)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${COLONNES_QUIZ}`,
    [createurId, categorieId, titre, description, niveau, tempsParQuestion]
  );
  return rows[0];
}

export async function listerQuizDuCreateur(createurId) {
  const { rows } = await requete(
    `SELECT q.id, q.titre, q.niveau, q.statut, q.motif_refus, q.cree_le, c.nom AS categorie,
            (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions
     FROM quiz q
     JOIN categorie c ON c.id = q.categorie_id
     WHERE q.createur_id = $1
     ORDER BY q.cree_le DESC`,
    [createurId]
  );
  return rows;
}

// Toujours filtrer par createur_id : un créateur ne voit jamais le quiz d'un autre (anti-IDOR)
export async function trouverQuizDuCreateur(id, createurId) {
  const { rows } = await requete(
    `SELECT ${COLONNES_QUIZ} FROM quiz WHERE id = $1 AND createur_id = $2`,
    [id, createurId]
  );
  return rows[0] ?? null;
}

export async function listerQuestionsAvecReponses(quizId) {
  const { rows } = await requete(
    `SELECT q.id, q.ordre, q.enonce, q.type, q.image, q.extrait_code, q.explication,
            json_agg(json_build_object('id', r.id, 'texte', r.texte, 'estCorrecte', r.est_correcte)
                     ORDER BY r.id) AS reponses
     FROM question q
     JOIN reponse r ON r.question_id = q.id
     WHERE q.quiz_id = $1
     GROUP BY q.id
     ORDER BY q.ordre`,
    [quizId]
  );
  return rows;
}

// Un champ non fourni (undefined → NULL) garde sa valeur grâce à COALESCE
export async function modifierQuiz(id, { categorieId, titre, description, niveau, tempsParQuestion }) {
  const { rows } = await requete(
    `UPDATE quiz SET
       categorie_id       = COALESCE($2, categorie_id),
       titre              = COALESCE($3, titre),
       description        = COALESCE($4, description),
       niveau             = COALESCE($5, niveau),
       temps_par_question = COALESCE($6, temps_par_question),
       statut             = 'BROUILLON'      -- un quiz refusé puis modifié redevient brouillon (RG-01)
     WHERE id = $1
     RETURNING ${COLONNES_QUIZ}`,
    [id, categorieId, titre, description, niveau, tempsParQuestion]
  );
  return rows[0];
}

export async function supprimerQuiz(id) {
  await requete('DELETE FROM quiz WHERE id = $1', [id]);
}

export async function compterQuestions(quizId) {
  const { rows } = await requete('SELECT count(*)::int AS n FROM question WHERE quiz_id = $1', [quizId]);
  return rows[0].n;
}

export function ajouterQuestion(quizId, { enonce, type, image, extraitCode, explication, reponses }) {
  return transaction(async (client) => {
    const { rows: [question] } = await client.query(
      `INSERT INTO question (quiz_id, ordre, enonce, type, image, extrait_code, explication)
       VALUES ($1, (SELECT COALESCE(MAX(ordre), 0) + 1 FROM question WHERE quiz_id = $1),
               $2, $3, $4, $5, $6)
       RETURNING id, ordre, enonce, type, image, extrait_code, explication`,
      [quizId, enonce, type, image, extraitCode, explication]
    );
    question.reponses = [];
    for (const r of reponses) {
      const { rows: [reponse] } = await client.query(
        `INSERT INTO reponse (question_id, texte, est_correcte) VALUES ($1, $2, $3)
         RETURNING id, texte, est_correcte AS "estCorrecte"`,
        [question.id, r.texte, r.estCorrecte]
      );
      question.reponses.push(reponse);
    }
    return question;
  });
}

// La suppression vérifie dans la MÊME requête : l'auteur et un quiz encore modifiable
export async function supprimerQuestion(questionId, createurId) {
  const { rowCount } = await requete(
    `DELETE FROM question q USING quiz z
     WHERE q.id = $1 AND z.id = q.quiz_id
       AND z.createur_id = $2 AND z.statut IN ('BROUILLON', 'REFUSE')`,
    [questionId, createurId]
  );
  return rowCount > 0;
}

export async function changerStatut(id, statut) {
  const { rows } = await requete(
    `UPDATE quiz SET
       statut      = $2::varchar,
       motif_refus = CASE WHEN $2::varchar = 'SOUMIS' THEN NULL ELSE motif_refus END
     WHERE id = $1
     RETURNING ${COLONNES_QUIZ}`,
    [id, statut]
  );
  return rows[0];
}