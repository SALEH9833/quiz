import { requete, transaction } from '../../db.js';
import { pointsObtenus, pointsTotal } from '../bareme.js';

const COLONNES_QUIZ = `id, createur_id, categorie_id, titre, description, niveau,
  statut, motif_refus, cree_le, publie_le,
  (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = quiz.id) AS duree_totale`;

export async function listerQuiz(statut) {
  const { rows } = await requete(
    `SELECT q.id, q.titre, q.niveau, q.statut, q.mode, q.cree_le, q.publie_le, q.categorie_id,
            u.pseudo AS createur, COALESCE(c.nom, 'Sans catégorie') AS categorie,
            (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions
     FROM quiz q
     JOIN utilisateur u ON u.id = q.createur_id
     LEFT JOIN categorie c ON c.id = q.categorie_id
     WHERE ($1::varchar IS NULL OR q.statut = $1) AND q.mode <> 'EXAMEN'
     ORDER BY COALESCE(q.publie_le, q.cree_le) DESC`,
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
export async function auteurDuQuiz(quizId) {
  const { rows } = await requete(
    'SELECT u.pseudo, u.email, u.actif, u.langue FROM quiz q JOIN utilisateur u ON u.id = q.createur_id WHERE q.id = $1',
    [quizId]
  );
  return rows[0] ?? null;
}

// ---------- Catégories (BF-A03) ----------

export async function creerCategorie(nom) {
  const { rows } = await requete('INSERT INTO categorie (nom) VALUES ($1) RETURNING id, nom', [nom]);
  return rows[0];
}

export async function supprimerCategorie(id) {
  const { rowCount } = await requete('DELETE FROM categorie WHERE id = $1', [id]);
  return rowCount > 0;
}

// ---------- Utilisateurs (BF-A04) ----------

const COLONNES_UTILISATEUR = 'id, pseudo, email, role, avatar, actif, cree_le';

const FILTRES_UTILISATEURS = `
  FROM utilisateur
  WHERE ($1::varchar IS NULL OR role = $1)
    AND ($2::text IS NULL OR pseudo ILIKE '%' || $2 || '%' ESCAPE '\\'
                          OR email  ILIKE '%' || $2 || '%' ESCAPE '\\')`;

export async function listerUtilisateurs({ role, recherche, limite, decalage }) {
  const filtres = [role, recherche];
  const [liste, compte] = await Promise.all([
    requete(
      `SELECT ${COLONNES_UTILISATEUR},
              (SELECT count(*)::int FROM quiz WHERE createur_id = utilisateur.id) AS nombre_quiz,
              (SELECT count(*)::int FROM partie WHERE joueur_id = utilisateur.id AND terminee_le IS NOT NULL)
                AS nombre_parties
       ${FILTRES_UTILISATEURS} ORDER BY cree_le DESC LIMIT $3 OFFSET $4`,
      [...filtres, limite, decalage]
    ),
    requete(`SELECT count(*)::int AS total ${FILTRES_UTILISATEURS}`, filtres),
  ]);
  return { utilisateurs: liste.rows, total: compte.rows[0].total };
}

export async function modifierUtilisateur(id, { role, actif }) {
  const { rows } = await requete(
    `UPDATE utilisateur SET role = COALESCE($2, role), actif = COALESCE($3, actif)
     WHERE id = $1 RETURNING ${COLONNES_UTILISATEUR}`,
    [id, role ?? null, actif ?? null]
  );
  // Désigné professeur (ou administrateur) : il n'est plus élève d'une classe
  if (rows[0] && role && role !== 'JOUEUR') await requete('DELETE FROM classe_eleve WHERE eleve_id = $1', [id]);
  return rows[0] ?? null;
}

// ---------- Tableau de bord (BF-A05) ----------

export async function tableauDeBord() {
  const [utilisateurs, quiz, parties] = await Promise.all([
    requete(`SELECT role, count(*)::int AS total, count(*) FILTER (WHERE actif)::int AS actifs
             FROM utilisateur GROUP BY role`),
    requete('SELECT statut, count(*)::int AS total FROM quiz GROUP BY statut'),
    requete(`SELECT count(*)::int AS total,
                    count(*) FILTER (WHERE terminee_le IS NOT NULL)::int AS terminees,
                    count(*) FILTER (WHERE joueur_id IS NULL)::int AS invites,
                    count(*) FILTER (WHERE commencee_le > now() - interval '7 days')::int AS sept_derniers_jours,
                    count(*) FILTER (WHERE retiree_du_classement)::int AS retirees
             FROM partie WHERE NOT essai`),
  ]);
  return { utilisateurs: utilisateurs.rows, quiz: quiz.rows, parties: parties.rows[0] };
}

// ---------- Scores frauduleux (BF-A06) ----------

export async function retirerPartie(id, retiree) {
  const { rows } = await requete(
    `UPDATE partie SET retiree_du_classement = $2 WHERE id = $1
     RETURNING id, quiz_id, joueur_id, score, duree_secondes, terminee_le, retiree_du_classement`,
    [id, retiree]
  );
  return rows[0] ?? null;
}

// Les parties terminées, filtrées par quiz, par catégorie et/ou par créateur du quiz (2000 au plus),
// retirées et invités compris. Sert à l'admin (scores suspects) et au créateur (ses rapports, ses exports).
// Jamais d'e-mail. Triées par catégorie, puis quiz, puis meilleur score.
// Les parties terminées, filtrées : un quiz, une catégorie (ou « sans catégorie »), un créateur,
// un type (QUIZ en ligne, EXAMEN, SESSION en direct) et une période (du … au …, inclus)
export async function listerPartiesFiltrees({
  quizId = null, categorieId = null, createurId = null, sansCategorie = false, type = null, du = null, au = null,
}) {
  const { rows } = await requete(
    `SELECT p.id, p.score, p.duree_secondes, p.terminee_le, p.retiree_du_classement,
            COALESCE(u.pseudo, p.participant, 'Invité') AS joueur, p.joueur_id IS NULL AS invite, p.exclue_le IS NOT NULL AS exclue,
            q.id AS quiz_id, q.titre AS quiz, c.id AS categorie_id, COALESCE(c.nom, 'Sans catégorie') AS categorie,
            CASE WHEN p.session_id IS NOT NULL THEN 'SESSION' WHEN q.mode = 'EXAMEN' THEN 'EXAMEN' ELSE 'QUIZ' END AS type,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte) AS bonnes_reponses,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte IS NOT NULL) AS nombre_questions,
            ${pointsObtenus('p')}, ${pointsTotal('p.quiz_id')}
     FROM partie p
     JOIN quiz q ON q.id = p.quiz_id
     LEFT JOIN categorie c ON c.id = q.categorie_id
     LEFT JOIN utilisateur u ON u.id = p.joueur_id
     WHERE p.terminee_le IS NOT NULL AND NOT p.essai
       AND ($1::uuid IS NULL OR p.quiz_id = $1)
       AND ($2::uuid IS NULL OR q.categorie_id = $2)
       AND ($3::uuid IS NULL OR q.createur_id = $3)
       AND (NOT $4::boolean OR q.categorie_id IS NULL)
       AND ($5::text IS NULL
            OR ($5 = 'SESSION' AND p.session_id IS NOT NULL)
            OR ($5 = 'EXAMEN' AND p.session_id IS NULL AND q.mode = 'EXAMEN')
            OR ($5 = 'QUIZ' AND p.session_id IS NULL AND q.mode <> 'EXAMEN'))
       AND ($6::date IS NULL OR p.terminee_le >= $6::date)
       AND ($7::date IS NULL OR p.terminee_le < $7::date + 1)
     ORDER BY COALESCE(c.nom, 'Sans catégorie'), q.titre, p.score DESC, p.duree_secondes ASC
     LIMIT 2000`,
    [quizId, categorieId, createurId, sansCategorie, type, du, au]
  );
  return rows;
}

export function listerParties(quizId) {
  return listerPartiesFiltrees({ quizId });
}

// Tout ou rien : les parties du compte (et leurs réponses), puis le compte (ses inscriptions aux examens,
// ses liens de mot de passe et ses sessions suivent par ON DELETE CASCADE)
export function supprimerUtilisateur(id) {
  return transaction(async (c) => {
    const { rows: [u] } = await c.query(
      `SELECT u.id, (SELECT count(*)::int FROM quiz q WHERE q.createur_id = u.id) AS quiz
       FROM utilisateur u WHERE u.id = $1 FOR UPDATE`,
      [id]
    );
    if (!u || u.quiz > 0) return u ?? null;
    await c.query('DELETE FROM partie WHERE joueur_id = $1', [id]);
    await c.query('DELETE FROM utilisateur WHERE id = $1', [id]);
    return u;
  });
}
