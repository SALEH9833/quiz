import { requete, transaction } from '../../db.js';

const COLONNES_QUIZ = `id, createur_id, categorie_id, titre, description, niveau,
  temps_par_question, statut, motif_refus, cree_le, publie_le, mode`;

// ---------- Catégories ----------

export async function listerCategories() {
  const { rows } = await requete('SELECT id, nom FROM categorie ORDER BY nom');
  return rows;
}

// Pour l'espace : qui a créé chaque catégorie, et combien de quiz l'utilisent
export async function listerCategoriesDetaillees() {
  const { rows } = await requete(
    `SELECT c.id, c.nom, c.cree_par, u.pseudo AS createur,
            (SELECT count(*)::int FROM quiz q WHERE q.categorie_id = c.id) AS nombre_quiz,
            c.suppression_demandee_par, d.pseudo AS demandeur, c.suppression_demandee_le
     FROM categorie c
     LEFT JOIN utilisateur u ON u.id = c.cree_par
     LEFT JOIN utilisateur d ON d.id = c.suppression_demandee_par
     ORDER BY c.suppression_demandee_le IS NULL, c.nom`
  );
  return rows;
}

// Un créateur demande la suppression d'une catégorie (une seule demande en cours à la fois)
export async function demanderSuppression(id, demandeurId) {
  const { rows } = await requete(
    `UPDATE categorie SET suppression_demandee_par = $2, suppression_demandee_le = now()
     WHERE id = $1 AND suppression_demandee_le IS NULL RETURNING id`,
    [id, demandeurId]
  );
  return rows.length > 0;
}

// Retirer la demande : par celui qui l'a faite (restriction), ou par l'admin qui la refuse (restriction = null)
export async function retirerDemande(id, restriction) {
  const { rowCount } = await requete(
    `UPDATE categorie SET suppression_demandee_par = NULL, suppression_demandee_le = NULL
     WHERE id = $1 AND suppression_demandee_le IS NOT NULL AND ($2::uuid IS NULL OR suppression_demandee_par = $2::uuid)`,
    [id, restriction]
  );
  return rowCount > 0;
}

export async function categorieExiste(id) {
  const { rowCount } = await requete('SELECT 1 FROM categorie WHERE id = $1', [id]);
  return rowCount > 0;
}

export async function creerCategorie(nom, creePar) {
  const { rows } = await requete(
    'INSERT INTO categorie (nom, cree_par) VALUES ($1, $2) RETURNING id, nom, cree_par',
    [nom, creePar]
  );
  return rows[0];
}

// creePar = null : pas de restriction (admin) ; sinon, seulement une catégorie créée par cette personne
export async function renommerCategorie(id, nom, creePar) {
  const { rows } = await requete(
    `UPDATE categorie SET nom = $2
     WHERE id = $1 AND ($3::uuid IS NULL OR cree_par = $3)
     RETURNING id, nom, cree_par`,
    [id, nom, creePar]
  );
  return rows[0] ?? null;
}

// ---------- Espace créateur ----------

export async function creerQuiz({ createurId, categorieId, titre, description, niveau, tempsParQuestion, mode = 'PUBLIC' }) {
  const { rows } = await requete(
    `INSERT INTO quiz (createur_id, categorie_id, titre, description, niveau, temps_par_question, mode)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${COLONNES_QUIZ}`,
    [createurId, categorieId, titre, description, niveau, tempsParQuestion, mode]
  );
  return rows[0];
}

export async function listerQuizDuCreateur(createurId) {
  const { rows } = await requete(
    `SELECT q.id, q.titre, q.niveau, q.statut, q.motif_refus, q.cree_le, q.categorie_id, c.nom AS categorie, q.mode,
            (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions,
            (SELECT count(*)::int FROM examen_eleve WHERE quiz_id = q.id) AS nombre_eleves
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
export async function modifierQuiz(id, { categorieId, titre, description, niveau, tempsParQuestion, mode }) {
  const { rows } = await requete(
    `UPDATE quiz SET
       categorie_id       = COALESCE($2, categorie_id),
       titre              = COALESCE($3, titre),
       description        = COALESCE($4, description),
       niveau             = COALESCE($5, niveau),
       temps_par_question = COALESCE($6, temps_par_question),
       mode               = COALESCE($7, mode),
       statut             = 'BROUILLON'      -- un quiz refusé puis modifié redevient brouillon (RG-01)
     WHERE id = $1
     RETURNING ${COLONNES_QUIZ}`,
    [id, categorieId, titre, description, niveau, tempsParQuestion, mode]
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

// À la soumission, l'ancien motif de refus est effacé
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

// ---------- Catalogue public (BF-P01 à BF-P03) ----------

const COLONNES_PUBLIQUES = `q.id, q.titre, q.description, q.niveau, q.temps_par_question, q.publie_le,
  c.id AS categorie_id, c.nom AS categorie, u.pseudo AS createur,
  (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions`;

// Les mêmes filtres pour la liste et pour le comptage : écrits une seule fois.
// Uniquement les quiz PUBLIÉS (RG-02). Jamais les questions ni les réponses ici (BNF-03)
const FILTRES_PUBLICS = `
  FROM quiz q
  JOIN categorie c ON c.id = q.categorie_id
  JOIN utilisateur u ON u.id = q.createur_id
  WHERE q.statut = 'PUBLIE' AND q.mode = 'PUBLIC'     -- un examen n'est jamais public
    AND ($1::uuid    IS NULL OR q.categorie_id = $1)
    AND ($2::varchar IS NULL OR q.niveau = $2)
    AND ($3::text    IS NULL OR q.titre ILIKE '%' || $3 || '%' ESCAPE '\\')`;

export async function listerQuizPublics({ categorieId, niveau, recherche, limite, decalage }) {
  const filtres = [categorieId, niveau, recherche];
  const [liste, compte] = await Promise.all([
    requete(
      `SELECT ${COLONNES_PUBLIQUES} ${FILTRES_PUBLICS} ORDER BY q.publie_le DESC LIMIT $4 OFFSET $5`,
      [...filtres, limite, decalage]
    ),
    requete(`SELECT count(*)::int AS total ${FILTRES_PUBLICS}`, filtres),
  ]);
  return { quiz: liste.rows, total: compte.rows[0].total };
}

export async function trouverQuizPublic(id) {
  const { rows } = await requete(
    `SELECT ${COLONNES_PUBLIQUES}
     FROM quiz q
     JOIN categorie c ON c.id = q.categorie_id
     JOIN utilisateur u ON u.id = q.createur_id
     WHERE q.id = $1 AND q.statut = 'PUBLIE' AND q.mode = 'PUBLIC'`,
    [id]
  );
  return rows[0] ?? null;
}
// ---------- Questions : modification et ordre (BF-C02) ----------

export async function trouverQuestionDuCreateur(questionId, createurId) {
  const { rows } = await requete(
    `SELECT q.id, q.quiz_id, z.statut
     FROM question q JOIN quiz z ON z.id = q.quiz_id
     WHERE q.id = $1 AND z.createur_id = $2`,
    [questionId, createurId]
  );
  return rows[0] ?? null;
}

// Remplace l'énoncé ET toutes les réponses, en une seule transaction
export function remplacerQuestion(questionId, { enonce, type, image, extraitCode, explication, reponses }) {
  return transaction(async (client) => {
    const { rows: [question] } = await client.query(
      `UPDATE question SET enonce = $2, type = $3, image = $4, extrait_code = $5, explication = $6
       WHERE id = $1
       RETURNING id, ordre, enonce, type, image, extrait_code, explication`,
      [questionId, enonce, type, image, extraitCode, explication]
    );
    await client.query('DELETE FROM reponse WHERE question_id = $1', [questionId]);
    question.reponses = [];
    for (const r of reponses) {
      const { rows: [reponse] } = await client.query(
        `INSERT INTO reponse (question_id, texte, est_correcte) VALUES ($1, $2, $3)
         RETURNING id, texte, est_correcte AS "estCorrecte"`,
        [questionId, r.texte, r.estCorrecte]
      );
      question.reponses.push(reponse);
    }
    return question;
  });
}

export async function idsDesQuestions(quizId) {
  const { rows } = await requete('SELECT id FROM question WHERE quiz_id = $1', [quizId]);
  return rows.map((r) => r.id);
}

// UNIQUE (quiz_id, ordre) : on décale d'abord tout, sinon deux questions auraient le même numéro
export function reordonner(quizId, questionIds) {
  return transaction(async (client) => {
    await client.query('UPDATE question SET ordre = ordre + 10000 WHERE quiz_id = $1', [quizId]);
    await client.query(
      `UPDATE question q SET ordre = n.position
       FROM unnest($2::uuid[]) WITH ORDINALITY AS n(id, position)
       WHERE q.id = n.id AND q.quiz_id = $1`,
      [quizId, questionIds]
    );
  });
}

// ---------- Statistiques d'un quiz (BF-C05) ----------

export async function statistiquesQuiz(quizId) {
  const { rows: [global] } = await requete(
    `SELECT count(*)::int AS parties,
            count(DISTINCT joueur_id)::int AS joueurs,
            count(*) FILTER (WHERE joueur_id IS NULL)::int AS parties_invites,
            COALESCE(round(avg(score)), 0)::int AS score_moyen,
            COALESCE(max(score), 0)::int AS meilleur_score,
            COALESCE(round(avg(duree_secondes)), 0)::int AS duree_moyenne_secondes
     FROM partie
     WHERE quiz_id = $1 AND terminee_le IS NOT NULL`,
    [quizId]
  );
  const { rows: questions } = await requete(
    `SELECT q.id, q.ordre, q.enonce,
            count(rj.id)::int AS reponses,
            COALESCE(round(100.0 * count(*) FILTER (WHERE rj.correcte) / NULLIF(count(rj.id), 0)), 0)::int
              AS taux_reussite
     FROM question q
     LEFT JOIN reponse_jouee rj ON rj.question_id = q.id
     WHERE q.quiz_id = $1
     GROUP BY q.id
     ORDER BY q.ordre`,
    [quizId]
  );
  return { ...global, questions };
}
