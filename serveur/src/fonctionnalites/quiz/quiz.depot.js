import { requete, transaction } from '../../db.js';

// duree_totale : la somme des temps de ses questions (chaque question a son temps)
const COLONNES_QUIZ = `id, createur_id, categorie_id, titre, description, niveau, image,
  statut, motif_refus, cree_le, publie_le, mode,
  (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = quiz.id) AS duree_totale`;

// ---------- Catégories ----------
// Communes : cree_par NULL (gérées par l'admin). Personnelles : celles d'un créateur, visibles par lui seul.

// Le filtre du catalogue : les communes, et les catégories qui ont au moins un quiz publié.
// Un seul nom par catégorie : si une commune et celle d'un professeur s'appellent pareil
// (« Cybersécurité »), elles n'apparaissent qu'une fois (la commune d'abord), et le filtre les prend toutes.
export async function listerCategories() {
  const { rows } = await requete(
    `SELECT DISTINCT ON (lower(c.nom)) c.id, c.nom FROM categorie c
     WHERE c.cree_par IS NULL
        OR EXISTS (SELECT 1 FROM quiz q WHERE q.categorie_id = c.id AND q.statut = 'PUBLIE' AND q.mode = 'PUBLIC')
     ORDER BY lower(c.nom), c.cree_par IS NOT NULL, c.id`
  );
  return rows;
}

// Celles qu'un créateur peut choisir : les communes, les siennes, et celles que ses quiz utilisent déjà
// (createurId NULL = l'admin : toutes)
export async function categoriesVisibles(createurId) {
  const { rows } = await requete(
    `SELECT c.id, c.nom, c.cree_par, u.pseudo AS createur,
            (SELECT count(*)::int FROM quiz q WHERE q.categorie_id = c.id
               AND ($1::uuid IS NULL OR q.createur_id = $1)) AS nombre_quiz
     FROM categorie c
     LEFT JOIN utilisateur u ON u.id = c.cree_par
     WHERE $1::uuid IS NULL OR c.cree_par IS NULL OR c.cree_par = $1
        OR EXISTS (SELECT 1 FROM quiz q WHERE q.categorie_id = c.id AND q.createur_id = $1)
     ORDER BY c.cree_par IS NULL, lower(c.nom)`,
    [createurId]
  );
  return rows;
}

// Ses quiz sans catégorie (après la suppression d'une catégorie)
export async function nombreSansCategorie(createurId) {
  const { rows } = await requete(
    'SELECT count(*)::int AS n FROM quiz WHERE categorie_id IS NULL AND ($1::uuid IS NULL OR createur_id = $1)', [createurId]
  );
  return rows[0].n;
}

// Peut-il ranger un quiz dans cette catégorie ? (commune, ou la sienne ; l'admin : toutes)
export async function categorieUtilisable(id, createurId) {
  const { rowCount } = await requete(
    `SELECT 1 FROM categorie WHERE id = $1 AND ($2::uuid IS NULL OR cree_par IS NULL OR cree_par = $2)`, [id, createurId]
  );
  return rowCount > 0;
}

export async function creerCategorie(nom, creePar) {
  const { rows } = await requete(
    'INSERT INTO categorie (nom, cree_par) VALUES ($1, $2) RETURNING id, nom, cree_par',
    [nom, creePar]
  );
  return rows[0];
}

// Renommer : le créateur, seulement les siennes ; l'admin (creePar = null), toutes
export async function renommerCategorie(id, nom, creePar) {
  const { rows } = await requete(
    `UPDATE categorie SET nom = $2
     WHERE id = $1 AND ($3::uuid IS NULL OR cree_par = $3)
     RETURNING id, nom`,
    [id, nom, creePar]
  );
  return rows[0] ?? null;
}

// Supprimer : ses quiz passent dans « Sans catégorie » (clé étrangère ON DELETE SET NULL)
export async function supprimerCategorie(id, creePar) {
  const { rows } = await requete(
    `WITH touches AS (SELECT count(*)::int AS n FROM quiz WHERE categorie_id = $1)
     DELETE FROM categorie WHERE id = $1 AND ($2::uuid IS NULL OR cree_par = $2)
     RETURNING (SELECT n FROM touches) AS quiz_deplaces`,
    [id, creePar]
  );
  return rows[0] ?? null;
}

export async function creerQuiz({ createurId, categorieId, titre, description, niveau, mode = 'PUBLIC', image = null }) {
  const { rows } = await requete(
    `INSERT INTO quiz (createur_id, categorie_id, titre, description, niveau, mode, image)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${COLONNES_QUIZ}`,
    [createurId, categorieId, titre, description, niveau, mode, image]
  );
  return rows[0];
}

export async function listerQuizDuCreateur(createurId) {
  const { rows } = await requete(
    `SELECT q.id, q.titre, q.niveau, q.statut, q.motif_refus, q.cree_le, q.categorie_id, COALESCE(c.nom, 'Sans catégorie') AS categorie, q.mode, q.copie_de,
            (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions,
            (SELECT count(*)::int FROM examen_eleve WHERE quiz_id = q.id) AS nombre_eleves
     FROM quiz q
     LEFT JOIN categorie c ON c.id = q.categorie_id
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
    `SELECT q.id, q.ordre, q.enonce, q.type, q.image, q.extrait_code, q.explication, q.temps, q.bareme::float8 AS bareme, q.marge::float8 AS marge,
            json_agg(json_build_object('id', r.id, 'texte', r.texte, 'image', r.image, 'estCorrecte', r.est_correcte)
                     ORDER BY r.rang NULLS LAST, r.id) AS reponses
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
export async function modifierQuiz(id, { categorieId, titre, description, niveau, mode, image }) {
  const { rows } = await requete(
    `UPDATE quiz SET
       categorie_id       = CASE WHEN $7 THEN NULL ELSE COALESCE($2, categorie_id) END,
       titre              = COALESCE($3, titre),
       description        = COALESCE($4, description),
       niveau             = COALESCE($5, niveau),
       mode               = COALESCE($6, mode),
       image              = CASE WHEN $8 THEN $9 ELSE image END,
       statut             = 'BROUILLON'      -- un quiz refusé puis modifié redevient brouillon (RG-01)
     WHERE id = $1
     RETURNING ${COLONNES_QUIZ}`,
    [id, categorieId, titre, description, niveau, mode, categorieId === null, image !== undefined, image ?? null]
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

export function ajouterQuestion(quizId, question) {
  return transaction((client) => insererQuestion(client, quizId, question));
}

// importer plusieurs questions d'un coup (fichier Excel ou CSV) : toutes ou aucune
export function ajouterQuestions(quizId, questions) {
  return transaction(async (client) => {
    const creees = [];
    for (const q of questions) creees.push(await insererQuestion(client, quizId, q));
    return creees;
  });
}

async function insererQuestion(client, quizId, { enonce, type, image, extraitCode, explication, temps, bareme = null, marge = null, reponses }) {
  const { rows: [question] } = await client.query(
    `INSERT INTO question (quiz_id, ordre, enonce, type, image, extrait_code, explication, temps, marge, bareme)
     VALUES ($1, (SELECT COALESCE(MAX(ordre), 0) + 1 FROM question WHERE quiz_id = $1),
             $2, $3, $4, $5, $6, COALESCE($7, 30), $8, COALESCE($9::numeric, 1))
     RETURNING id, ordre, enonce, type, image, extrait_code, explication, temps, bareme::float8 AS bareme, marge::float8 AS marge`,
    [quizId, enonce, type, image, extraitCode, explication, temps, marge, bareme]
  );
  question.reponses = [];
  for (const r of reponses) {
    const { rows: [reponse] } = await client.query(
      `INSERT INTO reponse (question_id, texte, est_correcte, rang, image) VALUES ($1, $2, $3, $4, $5)
       RETURNING id, texte, image, est_correcte AS "estCorrecte"`,
      [question.id, r.texte, r.estCorrecte, r.rang ?? null, r.image ?? null]
    );
    question.reponses.push(reponse);
  }
  return question;
}

// La suppression vérifie dans la MÊME requête : l'auteur et un quiz encore modifiable
// Supprime la question puis renumérote les autres (1, 2, 3...) : pas de trou dans la numérotation
export function supprimerQuestion(questionId, createurId) {
  return transaction(async (client) => {
    const { rows } = await client.query(
      `DELETE FROM question q USING quiz z
       WHERE q.id = $1 AND z.id = q.quiz_id
         AND z.createur_id = $2 AND z.statut IN ('BROUILLON', 'REFUSE')
       RETURNING q.quiz_id`,
      [questionId, createurId]
    );
    if (rows.length === 0) return false;
    await renumeroter(client, rows[0].quiz_id);
    return true;
  });
}

// UNIQUE (quiz_id, ordre) : on décale d'abord tout, puis on renumérote dans l'ordre actuel
async function renumeroter(client, quizId) {
  await client.query('UPDATE question SET ordre = ordre + 100000 WHERE quiz_id = $1', [quizId]);
  await client.query(
    `UPDATE question q SET ordre = n.rang
     FROM (SELECT id, row_number() OVER (ORDER BY ordre) AS rang FROM question WHERE quiz_id = $1) n
     WHERE q.id = n.id`,
    [quizId]
  );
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

// Publier : public tout de suite (le motif d'un ancien retrait s'efface)
export async function publierQuiz(id) {
  const { rows } = await requete(
    `UPDATE quiz SET statut = 'PUBLIE', mode = 'PUBLIC', publie_le = now(), motif_refus = NULL
     WHERE id = $1 AND statut IN ('BROUILLON', 'REFUSE') AND mode <> 'EXAMEN'
     RETURNING ${COLONNES_QUIZ}`,
    [id]
  );
  return rows[0] ?? null;
}

// ---------- Catalogue public (BF-P01 à BF-P03) ----------

const COLONNES_PUBLIQUES = `q.id, q.titre, q.description, q.niveau, q.publie_le,
  (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = q.id) AS duree_totale,
  c.id AS categorie_id, COALESCE(c.nom, 'Sans catégorie') AS categorie, u.pseudo AS createur,
  (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions`;

// Les mêmes filtres pour la liste et pour le comptage : écrits une seule fois.
// Uniquement les quiz PUBLIÉS (RG-02). Jamais les questions ni les réponses ici (BNF-03)
const FILTRES_PUBLICS = `
  FROM quiz q
  LEFT JOIN categorie c ON c.id = q.categorie_id
  JOIN utilisateur u ON u.id = q.createur_id
  WHERE q.statut = 'PUBLIE' AND q.mode = 'PUBLIC'     -- un examen n'est jamais public
    -- Une catégorie choisie compte avec ses homonymes (« Cybersécurité » commune et celle d'un professeur)
    AND ($1::uuid    IS NULL OR c.id IS NOT NULL
         AND lower(c.nom) = (SELECT lower(nom) FROM categorie WHERE id = $1))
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
     LEFT JOIN categorie c ON c.id = q.categorie_id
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
// temps non fourni (null) : la question garde le sien
export function remplacerQuestion(questionId, { enonce, type, image, extraitCode, explication, temps, bareme = null, marge = null, reponses }) {
  return transaction(async (client) => {
    const { rows: [question] } = await client.query(
      `UPDATE question SET enonce = $2, type = $3, image = $4, extrait_code = $5, explication = $6,
                           temps = COALESCE($7, temps), marge = $8, bareme = COALESCE($9::numeric, bareme)
       WHERE id = $1
       RETURNING id, ordre, enonce, type, image, extrait_code, explication, temps, bareme::float8 AS bareme, marge::float8 AS marge`,
      [questionId, enonce, type, image, extraitCode, explication, temps, marge, bareme]
    );
    await client.query('DELETE FROM reponse WHERE question_id = $1', [questionId]);
    question.reponses = [];
    for (const r of reponses) {
      const { rows: [reponse] } = await client.query(
        `INSERT INTO reponse (question_id, texte, est_correcte, rang, image) VALUES ($1, $2, $3, $4, $5)
         RETURNING id, texte, image, est_correcte AS "estCorrecte"`,
        [questionId, r.texte, r.estCorrecte, r.rang ?? null, r.image ?? null]
      );
      question.reponses.push(reponse);
    }
    return question;
  });
}

// Changer seulement le temps d'une question (depuis sa carte, dans l'éditeur) : quiz modifiable uniquement
export async function modifierTempsQuestion(questionId, createurId, temps) {
  const { rows } = await requete(
    `UPDATE question q SET temps = $3
     FROM quiz z
     WHERE q.id = $1 AND z.id = q.quiz_id AND z.createur_id = $2 AND z.statut IN ('BROUILLON', 'REFUSE')
     RETURNING q.id, q.temps`,
    [questionId, createurId, temps]
  );
  return rows[0] ?? null;
}

// Changer seulement les points d'une question (depuis sa carte) : quiz modifiable uniquement
export async function modifierBaremeQuestion(questionId, createurId, bareme) {
  const { rows } = await requete(
    `UPDATE question q SET bareme = $3
     FROM quiz z
     WHERE q.id = $1 AND z.id = q.quiz_id AND z.createur_id = $2 AND z.statut IN ('BROUILLON', 'REFUSE')
     RETURNING q.id, q.bareme::float8 AS bareme`,
    [questionId, createurId, bareme]
  );
  return rows[0] ?? null;
}

// Le même temps et/ou les mêmes points pour toutes les questions du quiz (null = inchangé)
export async function reglerQuestions(quizId, { temps, bareme }) {
  const { rowCount } = await requete(
    `UPDATE question SET temps = COALESCE($2, temps), bareme = COALESCE($3::numeric, bareme) WHERE quiz_id = $1`,
    [quizId, temps, bareme]
  );
  return rowCount;
}

export async function idsDesQuestions(quizId) {
  const { rows } = await requete('SELECT id FROM question WHERE quiz_id = $1', [quizId]);
  return rows.map((r) => r.id);
}

// UNIQUE (quiz_id, ordre) : on décale d'abord tout, sinon deux questions auraient le même numéro
export function reordonner(quizId, questionIds) {
  return transaction(async (client) => {
    await client.query('UPDATE question SET ordre = ordre + 100000 WHERE quiz_id = $1', [quizId]);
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
     WHERE quiz_id = $1 AND terminee_le IS NOT NULL AND NOT essai`,
    [quizId]
  );
  const { rows: questions } = await requete(
    `SELECT q.id, q.ordre, q.enonce, q.type,
            count(rj.id)::int AS reponses,
            count(rj.id) FILTER (WHERE rj.correcte IS FALSE)::int AS ratees,
            -- sans réponse : le temps est écoulé avant que l'élève choisisse ou écrive quoi que ce soit
            count(rj.id) FILTER (WHERE NOT EXISTS (SELECT 1 FROM reponse_choisie rc WHERE rc.reponse_jouee_id = rj.id)
                                   AND COALESCE(rj.texte_saisi, '') = '')::int AS sans_reponse,
            COALESCE(round(100.0 * count(*) FILTER (WHERE rj.correcte) / NULLIF(count(rj.id), 0)), 0)::int
              AS taux_reussite
     FROM question q
     LEFT JOIN reponse_jouee rj ON rj.question_id = q.id
       AND NOT EXISTS (SELECT 1 FROM partie pe WHERE pe.id = rj.partie_id AND pe.essai)   -- les essais du professeur ne comptent pas
     WHERE q.quiz_id = $1
     GROUP BY q.id
     ORDER BY q.ordre`,
    [quizId]
  );
  // Le détail des erreurs (BF-C33) : combien d'élèves ont choisi chaque réponse, et les mauvaises réponses
  // tapées les plus fréquentes (réponse courte, nombre, trous). Les essais du professeur ne comptent pas.
  const { rows: choix } = await requete(
    `SELECT r.question_id, r.id, r.texte, r.image, r.est_correcte,
            count(rc.reponse_jouee_id)::int AS choisie
     FROM reponse r
     JOIN question q ON q.id = r.question_id AND q.quiz_id = $1
       AND q.type IN ('QCM_UNIQUE', 'QCM_MULTIPLE', 'VRAI_FAUX', 'SONDAGE')
     LEFT JOIN reponse_choisie rc ON rc.reponse_id = r.id
       AND NOT EXISTS (SELECT 1 FROM reponse_jouee rj JOIN partie pe ON pe.id = rj.partie_id
                       WHERE rj.id = rc.reponse_jouee_id AND pe.essai)
     GROUP BY r.id
     ORDER BY r.rang NULLS LAST, r.id`,
    [quizId]
  );
  const { rows: saisies } = await requete(
    `SELECT question_id, texte, nombre FROM (
       SELECT rj.question_id, lower(trim(rj.texte_saisi)) AS texte, count(*)::int AS nombre,
              row_number() OVER (PARTITION BY rj.question_id ORDER BY count(*) DESC, lower(trim(rj.texte_saisi))) AS rang
       FROM reponse_jouee rj
       JOIN question q ON q.id = rj.question_id AND q.quiz_id = $1 AND q.type IN ('REPONSE_COURTE', 'NUMERIQUE', 'TROUS')
       JOIN partie p ON p.id = rj.partie_id AND NOT p.essai
       WHERE rj.correcte IS FALSE AND COALESCE(trim(rj.texte_saisi), '') <> ''
       GROUP BY rj.question_id, lower(trim(rj.texte_saisi))
     ) t WHERE rang <= 5`,
    [quizId]
  );
  for (const q of questions) {
    const reponses = choix.filter((c) => c.question_id === q.id)
      .map(({ question_id: _, est_correcte: correcte, ...c }) => ({ ...c, correcte }));
    if (reponses.length) q.choix = reponses;
    const erreurs = saisies.filter((e) => e.question_id === q.id).map(({ texte, nombre }) => ({ texte, nombre }));
    if (erreurs.length) q.erreursSaisies = erreurs;
  }
  return { ...global, questions };
}
