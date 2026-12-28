import { requete, transaction } from '../../db.js';
import { pointsObtenus, pointsTotal } from '../bareme.js';
import { inscrireClasseAuDevoir } from '../classes/classes.depot.js';

// Un participant est « connecté » si son navigateur s'est manifesté dans les dernières secondes
// (il se manifeste toutes les 1,5 s en salle d'attente et toutes les 3 s pendant le test)
export const EN_LIGNE_SECONDES = 10;

export async function quizDeLHote(quizId, hoteId) {
  const { rows } = await requete(
    `SELECT z.id, z.titre, (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions
     FROM quiz z WHERE z.id = $1 AND z.createur_id = $2`,
    [quizId, hoteId]
  );
  return rows[0] ?? null;
}

// Le code est tiré au hasard par le service ; l'index unique refuse un code déjà pris par une session ouverte
// devoir : ouvert tout de suite (lancee_le), chacun entre quand il veut, jusqu'à echeance (null : sans date limite)
// classeId : un devoir donné à une classe ; chaque élève de la classe y a sa ligne tout de suite
export async function creerSession({ quizId, hoteId, code, surveillee, appareils, avertissements, ordreAleatoire, pilote = false, chrono = null, retardataires = false, devoir = false, echeance = null, classeId = null, sansCorrection = false, melanger = false }) {
  return transaction(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO session (quiz_id, hote_id, code, surveillee, appareils, avertissements, ordre_aleatoire, direct_pilote, direct_chrono, retardataires,
                            devoir, echeance, lancee_le, classe_id, sans_correction, questions_melangees)
       VALUES ($1, $2, $3, $4, $5::varchar(10)[], $6, $7, $8, $9, $10, $11, $12, CASE WHEN $11 THEN now() END, $13, $14, $15) RETURNING id, code`,
      [quizId, hoteId, code, surveillee, appareils, avertissements, ordreAleatoire, pilote, chrono, retardataires, devoir, echeance, classeId, sansCorrection, melanger]
    );
    if (classeId) await inscrireClasseAuDevoir(rows[0].id, classeId, c);
    return rows[0];
  });
}

export async function listerSessions(hoteId) {
  const { rows } = await requete(
    `SELECT s.id, s.code, s.ouverte, s.surveillee, s.avertissements, s.appareils, s.ordre_aleatoire, s.direct_pilote AS pilote, s.sans_correction, s.questions_melangees AS melanger, s.direct_chrono AS chrono, s.creee_le, s.fermee_le, s.devoir, s.echeance, z.titre,
            (SELECT nom FROM classe WHERE id = s.classe_id) AS classe,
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
            s.temps_ajoute, s.temps_ajoute_le, s.avertissements, s.en_pause_le, s.ordre_aleatoire, s.direct_pilote AS pilote, s.sans_correction, s.questions_melangees AS melanger, s.direct_chrono AS chrono, s.retardataires,
            s.devoir, s.echeance, s.devoir AND s.echeance IS NOT NULL AND s.echeance < now() AS delai_depasse,
            s.classe_id, (SELECT nom FROM classe WHERE id = s.classe_id) AS classe,
            z.id AS quiz_id, z.titre, z.image, (z.mode = 'EXAMEN' OR s.sans_correction) AS examen,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id AND type <> 'SONDAGE') AS nombre_notees,
            ${pointsTotal('z.id')}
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
            pa.vu_le > now() - interval '${EN_LIGNE_SECONDES} seconds' AS en_ligne,
            pa.retour_demande_le, pa.retour_decision, pa.appareil = ANY(s.appareils) AS appareil_autorise,
            pa.acces, pa.acces_demande_le, pa.echeance, pa.eleve_id,
            -- En direct : les questions déjà passées par la classe qu'un élève arrivé en retard doit encore jouer
            CASE WHEN s.ordre_aleatoire = false AND s.direct_rang IS NOT NULL AND p.id IS NOT NULL
                      AND p.terminee_le IS NULL AND p.exclue_le IS NULL
              THEN (SELECT count(*)::int FROM question q
                    WHERE q.quiz_id = s.quiz_id
                      AND (q.ordre < s.direct_rang OR (q.ordre = s.direct_rang AND s.direct_phase <> 'QUESTION'))
                      AND NOT EXISTS (SELECT 1 FROM reponse_jouee rj WHERE rj.partie_id = p.id AND rj.question_id = q.id))
              ELSE 0 END AS a_rattraper,
            CASE WHEN pa.reaction_le > now() - interval '4 seconds' THEN pa.reaction END AS reaction,
            CASE WHEN pa.reaction_le > now() - interval '4 seconds' THEN pa.reaction_le END AS reaction_le,
            p.score, p.duree_secondes, p.commencee_le, p.terminee_le,
            COALESCE(p.exclue_le IS NOT NULL, false) AS exclu,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id) AS repondues,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte) AS bonnes_reponses,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte = false) AS fausses_reponses,
            ${pointsObtenus('p')}, ${pointsTotal('s.quiz_id')},
            -- Sa dernière réponse (juste, fausse, ou sondage) : le professeur la voit un instant sur sa carte
            (SELECT json_build_object('correcte', rj.correcte, 'le', rj.repondue_le,
                                      'recente', rj.repondue_le > now() - interval '3 seconds') FROM reponse_jouee rj
             WHERE rj.partie_id = p.id ORDER BY rj.repondue_le DESC, rj.id DESC LIMIT 1) AS derniere_reponse,
            COALESCE((SELECT json_agg(json_build_object('type', i.type, 'survenuLe', i.survenu_le, 'exclusion', i.exclusion) ORDER BY i.survenu_le)
                      FROM incident i WHERE i.partie_id = p.id), '[]') AS incidents
     FROM participant pa
     JOIN session s ON s.id = pa.session_id
     LEFT JOIN partie p ON p.id = pa.partie_id
     WHERE pa.session_id = $1
     ORDER BY p.id IS NULL, p.exclue_le IS NOT NULL, p.score DESC NULLS LAST, p.duree_secondes NULLS LAST, pa.rejoint_le`,
    [sessionId]
  );
  return rows;
}

// La page du professeur est ouverte : elle se manifeste toutes les 2 s
export async function hoteVu(id) {
  await requete('UPDATE session SET hote_vu_le = now() WHERE id = $1 AND ouverte', [id]);
}

// Le professeur est parti (plus de nouvelles de sa page depuis 2 minutes) : les sessions se ferment toutes seules
export const ABANDON_MINUTES = 2;
export async function fermerSessionsAbandonnees(sessionId = null) {
  return transaction(async (c) => {
    const { rows } = await c.query(
      `UPDATE session SET ouverte = false, fermee_le = now(), en_pause_le = NULL
       WHERE ouverte AND NOT devoir AND hote_vu_le < now() - interval '${ABANDON_MINUTES} minutes'
         AND ($1::uuid IS NULL OR id = $1)
       RETURNING id`,
      [sessionId]
    );
    if (rows.length === 0) return 0;
    await c.query(
      `UPDATE partie SET terminee_le = now(), question_envoyee_le = NULL,
         duree_secondes = EXTRACT(EPOCH FROM (now() - commencee_le))::int
       WHERE session_id = ANY($1::uuid[]) AND terminee_le IS NULL`,
      [rows.map((r) => r.id)]
    );
    return rows.length;
  });
}

// Changer les appareils autorisés (avant le lancement)
export async function changerAppareils(id, appareils) {
  const { rowCount } = await requete(
    `UPDATE session SET appareils = $2::varchar(10)[] WHERE id = $1 AND ouverte AND lancee_le IS NULL`, [id, appareils]
  );
  return rowCount > 0;
}

// Pause : on note le moment ; reprise : chaque chrono est décalé de la durée de la pause
export async function mettreEnPause(id) {
  const { rowCount } = await requete(
    `UPDATE session SET en_pause_le = now() WHERE id = $1 AND ouverte AND lancee_le IS NOT NULL AND en_pause_le IS NULL`, [id]
  );
  return rowCount > 0;
}
export async function reprendre(id) {
  return transaction(async (c) => {
    const { rows } = await c.query(
      `SELECT en_pause_le FROM session WHERE id = $1 AND ouverte AND en_pause_le IS NOT NULL FOR UPDATE`, [id]
    );
    if (rows.length === 0) return false;
    await c.query(
      `UPDATE partie SET question_envoyee_le = question_envoyee_le + (now() - $2::timestamptz)
       WHERE session_id = $1 AND terminee_le IS NULL AND question_envoyee_le IS NOT NULL`,
      [id, rows[0].en_pause_le]
    );
    // Session en direct : le chrono de la question et l'étape en cours reprennent là où ils étaient
    await c.query(
      `UPDATE session SET en_pause_le = NULL,
              direct_debut = direct_debut + (now() - en_pause_le),
              direct_fin = direct_fin + (now() - en_pause_le)
       WHERE id = $1`,
      [id]
    );
    return true;
  });
}

// Un élève arrivé après le lancement demande l'accès : accepter (il entre et commence) ou refuser
export async function deciderAcces(sessionId, participantId, decision) {
  const { rowCount } = await requete(
    `UPDATE participant SET acces = CASE WHEN $3::varchar = 'ACCEPTE' THEN NULL ELSE 'REFUSE' END
     WHERE id = $2 AND session_id = $1 AND acces = 'EN_ATTENTE'`,
    [sessionId, participantId, decision]
  );
  return rowCount > 0;
}

// La demande de retour d'un élève exclu : accepter (il reprend où il en était) ou refuser (il garde son score)
export async function deciderRetour(sessionId, participantId, decision) {
  return transaction(async (c) => {
    const { rows } = await c.query(
      `UPDATE participant SET retour_decision = $3::varchar, reprise_autorisee = ($3::varchar = 'ACCEPTE')
       WHERE id = $2 AND session_id = $1 AND retour_demande_le IS NOT NULL AND retour_decision IS NULL
       RETURNING partie_id`,
      [sessionId, participantId, decision]
    );
    if (rows.length === 0) return false;
    if (decision === 'ACCEPTE') {
      // La partie reprend : plus exclue, plus terminée ; la question en cours repart avec un chrono neuf
      await c.query(
        `UPDATE partie SET exclue_le = NULL, terminee_le = NULL, duree_secondes = NULL, question_envoyee_le = now()
         WHERE id = $1`,
        [rows[0].partie_id]
      );
    }
    return true;
  });
}

export async function changerRetardataires(id, retardataires) {
  const { rowCount } = await requete('UPDATE session SET retardataires = $2 WHERE id = $1 AND ouverte', [id, retardataires]);
  return rowCount > 0;
}

// Le chrono des questions pilotées : à tout moment tant que la session est ouverte (compte dès la question suivante)
export async function changerChrono(id, chrono) {
  const { rowCount } = await requete('UPDATE session SET direct_chrono = $2 WHERE id = $1 AND ouverte', [id, chrono]);
  return rowCount > 0;
}

export async function changerDeroule(id, ordreAleatoire, pilote, sansCorrection = false, melanger = false) {
  const { rowCount } = await requete(
    'UPDATE session SET ordre_aleatoire = $2, direct_pilote = $3, sans_correction = $4, questions_melangees = $5 WHERE id = $1 AND lancee_le IS NULL AND ouverte',
    [id, ordreAleatoire, pilote, sansCorrection, melanger]
  );
  return rowCount > 0;
}

// Reprise autorisée par le professeur : la prochaine ouverture du test ne compte pas comme un écart ;
// une partie exclue reprend (comme un retour accepté), avec un chrono neuf pour sa question
export async function autoriserReprise(sessionId, participantId) {
  return transaction(async (c) => {
    const { rows } = await c.query(
      `UPDATE participant pa SET reprise_autorisee = true,
              retour_demande_le = CASE WHEN p.exclue_le IS NOT NULL THEN COALESCE(pa.retour_demande_le, now()) ELSE pa.retour_demande_le END,
              retour_decision = CASE WHEN p.exclue_le IS NOT NULL THEN 'ACCEPTE' ELSE pa.retour_decision END
       FROM partie p, session s
       WHERE pa.id = $2 AND pa.session_id = $1 AND p.id = pa.partie_id AND s.id = pa.session_id AND s.ouverte
         AND (p.terminee_le IS NULL OR p.exclue_le IS NOT NULL)
       RETURNING p.id AS partie_id, p.exclue_le IS NOT NULL AS exclue`,
      [sessionId, participantId]
    );
    if (rows.length === 0) return false;
    if (rows[0].exclue) {
      await c.query(
        `UPDATE partie SET exclue_le = NULL, terminee_le = NULL, duree_secondes = NULL, question_envoyee_le = now() WHERE id = $1`,
        [rows[0].partie_id]
      );
    }
    return true;
  });
}

// Lancer le test : les participants en salle d'attente peuvent commencer
export async function lancerTest(id) {
  const { rowCount } = await requete(
    'UPDATE session SET lancee_le = now() WHERE id = $1 AND ouverte AND lancee_le IS NULL', [id]
  );
  return rowCount > 0;
}

// +N secondes à la question en cours de chacun : on recule le départ de son chrono
export async function ajouterTemps(id, secondes) {
  return transaction(async (c) => {
    const { rowCount } = await c.query(
      `UPDATE session SET temps_ajoute = temps_ajoute + $2, temps_ajoute_le = now()
       WHERE id = $1 AND ouverte AND lancee_le IS NOT NULL`,
      [id, secondes]
    );
    if (rowCount === 0) return null;
    const { rowCount: parties } = await c.query(
      `UPDATE partie SET question_envoyee_le = question_envoyee_le + make_interval(secs => $2)
       WHERE session_id = $1 AND terminee_le IS NULL AND question_envoyee_le IS NOT NULL`,
      [id, secondes]
    );
    // Session en direct : le chrono de la question de la salle
    await c.query(
      `UPDATE session SET direct_fin = direct_fin + make_interval(secs => $2) WHERE id = $1 AND direct_phase = 'QUESTION'`,
      [id, secondes]
    );
    return parties;
  });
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
    await c.query('UPDATE session SET ouverte = false, fermee_le = now(), en_pause_le = NULL WHERE id = $1 AND ouverte', [id]);
    await c.query(
      `UPDATE partie SET terminee_le = now(), question_envoyee_le = NULL,
         duree_secondes = EXTRACT(EPOCH FROM (now() - commencee_le))::int
       WHERE session_id = $1 AND terminee_le IS NULL`,
      [id]
    );
  });
}

// Devoir : la date limite de toute la classe (null : sans date limite), tant que le devoir est ouvert
export async function changerEcheance(id, echeance) {
  const { rowCount } = await requete('UPDATE session SET echeance = $2 WHERE id = $1 AND devoir AND ouverte', [id, echeance]);
  return rowCount > 0;
}

// Devoir : une date limite à part pour un élève (null : la même que la classe)
export async function changerEcheanceParticipant(sessionId, participantId, echeance) {
  const { rowCount } = await requete(
    `UPDATE participant pa SET echeance = $3 FROM session s
     WHERE pa.id = $2 AND pa.session_id = $1 AND s.id = pa.session_id AND s.devoir AND s.ouverte`,
    [sessionId, participantId, echeance]
  );
  return rowCount > 0;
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
