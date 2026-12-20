// Le barème (migration 026) : les morceaux de SQL qui calculent la note d'une partie.
// points_obtenus : la somme des points des questions justes de la partie
// points_total   : la somme des points des questions du quiz (un sondage ne compte pas)
export const pointsObtenus = (partie) =>
  `(SELECT COALESCE(sum(qb.bareme), 0)::float8 FROM reponse_jouee rjb JOIN question qb ON qb.id = rjb.question_id
    WHERE rjb.partie_id = ${partie}.id AND rjb.correcte) AS points_obtenus`;

export const pointsTotal = (quiz) =>
  `(SELECT COALESCE(sum(bareme), 0)::float8 FROM question WHERE quiz_id = ${quiz} AND type <> 'SONDAGE') AS points_total`;
