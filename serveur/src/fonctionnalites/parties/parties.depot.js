import { requete } from '../../db.js';
import { melanger } from '../../ordre.js';
import { pointsObtenus, pointsTotal } from '../bareme.js';

// Hors transaction, on utilise le pool ; dans une transaction, le service passe son client
const base = { query: requete };

export async function trouverQuizJouable(id) {
  const { rows } = await requete(
    `SELECT id, titre, image FROM quiz WHERE id = $1 AND statut = 'PUBLIE' AND mode = 'PUBLIC'`,
    [id]
  );
  return rows[0] ?? null;
}

// Le quiz d'un professeur, pour l'essayer : quel que soit son statut ou son mode, s'il a au moins une question
export async function quizAEssayer(id, createurId) {
  const { rows } = await requete(
    `SELECT id, titre, image FROM quiz WHERE id = $1 AND createur_id = $2 AND EXISTS (SELECT 1 FROM question WHERE quiz_id = quiz.id)`,
    [id, createurId]
  );
  return rows[0] ?? null;
}

// Les parties d'essai de plus de 3 heures s'effacent (elles ne servaient qu'à vérifier le quiz)
export async function effacerEssais() {
  const { rowCount } = await requete(`DELETE FROM partie WHERE essai AND commencee_le < now() - interval '3 hours'`);
  return rowCount;
}

export async function creerPartie({ quizId, joueurId, jetonPartage, sessionId = null, participant = null, appareil = null, essai = false }, c = base) {
  const { rows } = await c.query(
    `INSERT INTO partie (quiz_id, joueur_id, jeton_partage, session_id, participant, appareil, essai)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [quizId, joueurId, jetonPartage, sessionId, participant, appareil, essai]
  );
  return rows[0].id;
}

// La prochaine question sans réponse, SANS les bonnes réponses (BNF-03).
// Partie seule (sans session) : l'ordre des questions est tiré au hasard pour CHAQUE partie (md5 de la
// partie + la question), stable si on recharge la page ; les réponses sont mélangées.
// Session : l'ordre de l'éditeur, questions et réponses, sauf « chacun à son rythme » quand le professeur
// a choisi de mélanger (questions_melangees) : deux voisins n'ont pas la même question au même moment.
// « position » : le rang de la question dans CETTE partie.
export async function questionSuivante(quizId, partieId, c = base) {
  const { rows } = await c.query(
    `WITH reglage AS (
       SELECT CASE WHEN s.id IS NULL THEN true ELSE s.ordre_aleatoire AND s.questions_melangees END AS melange
       FROM partie p LEFT JOIN session s ON s.id = p.session_id
       WHERE p.id = $2
     )
     SELECT q.id, q.ordre, q.enonce, q.type, q.image, q.extrait_code, q.temps,
            (SELECT count(*)::int FROM question WHERE quiz_id = $1) AS nombre_questions,
            (SELECT count(*)::int + 1 FROM reponse_jouee WHERE partie_id = $2) AS position,
            -- Réponse courte et numérique : les réponses acceptées ne partent JAMAIS vers le joueur
            CASE WHEN q.type IN ('REPONSE_COURTE', 'NUMERIQUE', 'TROUS') THEN '[]'::json ELSE
            (SELECT json_agg(json_build_object('id', r.id, 'texte', r.texte, 'image', r.image, 'rang', r.rang)
                             ORDER BY CASE WHEN (SELECT melange FROM reglage) THEN random() END, r.rang NULLS LAST, r.id)
               FROM reponse r WHERE r.question_id = q.id) END AS reponses
     FROM question q
     WHERE q.quiz_id = $1
       AND NOT EXISTS (SELECT 1 FROM reponse_jouee rj WHERE rj.partie_id = $2 AND rj.question_id = q.id)
     ORDER BY CASE WHEN COALESCE((SELECT melange FROM reglage), true) THEN md5($2::text || q.id::text) END, q.ordre
     LIMIT 1`,
    [quizId, partieId]
  );
  const question = rows[0] ?? null;
  if (!question) return null;
  // Remettre dans l'ordre : TOUJOURS mélangé (même « le même ordre pour tous »), jamais dans le bon ordre.
  // melanger() compare avec le BON ordre : on trie d'abord par rang (la requête a pu mélanger au hasard).
  if (question.type === 'ORDRE') {
    question.reponses = melanger([...question.reponses].sort((a, b) => a.rang - b.rang), partieId);
  }
  // Le rang (le bon ordre) ne part jamais vers le joueur
  question.reponses = question.reponses.map(({ id, texte, image }) => ({ id, texte, ...(image ? { image } : {}) }));
  return question;
}

export async function marquerQuestionEnvoyee(partieId, c = base) {
  await c.query('UPDATE partie SET question_envoyee_le = now() WHERE id = $1', [partieId]);
}

// "ecoule" : les secondes écoulées depuis l'envoi de la question, mesurées par le SERVEUR
export async function chargerPartie(id, c = base, { verrouiller = false } = {}) {
  const { rows } = await c.query(
    `SELECT p.id, p.quiz_id, p.joueur_id, p.score, p.duree_secondes, p.jeton_partage, p.terminee_le,
            p.exclue_le, p.session_id, z.titre, z.image, p.essai,
            -- Un essai d'examen se joue comme un quiz : correction visible, sans surveillance
            -- Session « sans correction » : comme un examen, l'élève ne voit ni juste/faux ni ses points pendant le quiz
            CASE WHEN p.essai THEN 'PUBLIC' WHEN s.sans_correction THEN 'EXAMEN' ELSE z.mode END AS mode, s.ordre_aleatoire = false AS direct,
            (NOT p.essai AND (z.mode = 'EXAMEN' OR COALESCE(s.surveillee, false))) AS surveillee,
            s.avertissements, s.en_pause_le IS NOT NULL AS en_pause,
            (SELECT retour_decision FROM participant WHERE partie_id = p.id) AS retour_decision,
            -- Devoir à la maison : la date limite (celle de l'élève si elle a été prolongée pour lui) est passée
            COALESCE((SELECT CASE WHEN s.devoir AND s.echeance IS NOT NULL THEN GREATEST(s.echeance, pa.echeance) END < now() FROM participant pa WHERE pa.partie_id = p.id), false) AS delai_depasse,
            -- pendant une pause, le temps est gelé au moment de la pause
            EXTRACT(EPOCH FROM (COALESCE(s.en_pause_le, now()) - p.question_envoyee_le)) AS ecoule
     FROM partie p
     JOIN quiz z ON z.id = p.quiz_id
     LEFT JOIN session s ON s.id = p.session_id
     WHERE p.id = $1
     ${verrouiller ? 'FOR UPDATE OF p' : ''}`,
    [id]
  );
  return rows[0] ?? null;
}

export async function correction(questionId, c = base) {
  const { rows } = await c.query(
    `SELECT q.explication, q.marge::float8 AS marge,
            json_agg(json_build_object('id', r.id, 'texte', r.texte, 'image', r.image, 'est_correcte', r.est_correcte) ORDER BY r.rang NULLS LAST, r.id) AS reponses
     FROM question q
     JOIN reponse r ON r.question_id = q.id
     WHERE q.id = $1
     GROUP BY q.id`,
    [questionId]
  );
  return rows[0];
}

// texteSaisi : réponse courte, le mot tapé par le joueur
export async function enregistrerReponse({ partieId, questionId, tempsRestant, correcte, points, reponseIds, texteSaisi = null }, c = base) {
  const { rows: [reponseJouee] } = await c.query(
    `INSERT INTO reponse_jouee (partie_id, question_id, temps_restant, correcte, points, texte_saisi)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [partieId, questionId, tempsRestant, correcte, points, texteSaisi]
  );
  if (reponseIds.length > 0) {
    await c.query(
      `INSERT INTO reponse_choisie (reponse_jouee_id, reponse_id, position)
       SELECT $1, t.id, t.position FROM unnest($2::uuid[]) WITH ORDINALITY AS t(id, position)`,
      [reponseJouee.id, reponseIds]
    );
  }
  const { rows: [partie] } = await c.query(
    'UPDATE partie SET score = score + $2 WHERE id = $1 RETURNING score',
    [partieId, points]
  );
  return partie.score;
}

export async function terminerPartie(partieId, c = base) {
  await c.query(
    `UPDATE partie SET
       terminee_le = now(),
       question_envoyee_le = NULL,
       duree_secondes = EXTRACT(EPOCH FROM (now() - commencee_le))::int
     WHERE id = $1`,
    [partieId]
  );
}

// Après la fin seulement : la correction complète, avec ce que le joueur a choisi
export async function detailPartie(partieId) {
  const { rows } = await requete(
    `SELECT q.ordre, q.enonce, q.type, q.explication, q.marge::float8 AS marge, q.bareme::float8 AS bareme, rj.correcte, rj.points, rj.temps_restant, rj.texte_saisi,
            (SELECT json_agg(json_build_object(
                      'id', r.id, 'texte', r.texte, 'image', r.image, 'estCorrecte', r.est_correcte,
                      'choisie', EXISTS (SELECT 1 FROM reponse_choisie rc
                                         WHERE rc.reponse_jouee_id = rj.id AND rc.reponse_id = r.id),
                      'position', (SELECT rc.position FROM reponse_choisie rc
                                   WHERE rc.reponse_jouee_id = rj.id AND rc.reponse_id = r.id))
                    ORDER BY r.rang NULLS LAST, r.id)
               FROM reponse r WHERE r.question_id = q.id) AS reponses
     FROM reponse_jouee rj
     JOIN question q ON q.id = rj.question_id
     WHERE rj.partie_id = $1
     ORDER BY q.ordre`,
    [partieId]
  );
  return rows;
}

// Le barème du quiz : la somme des points de ses questions (un sondage ne compte pas)
export async function pointsDuQuiz(quizId) {
  const { rows } = await requete(
    `SELECT COALESCE(sum(bareme), 0)::float8 AS total FROM question WHERE quiz_id = $1 AND type <> 'SONDAGE'`, [quizId]);
  return rows[0].total;
}

// Le partage public : pseudo (ou « Invité »), jamais l'e-mail (RG-15)
export async function trouverPartage(jeton) {
  const { rows } = await requete(
    `SELECT COALESCE(u.pseudo, 'Invité') AS joueur, z.id AS quiz_id, z.titre AS quiz, p.score, p.duree_secondes,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte) AS bonnes_reponses,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte IS NOT NULL) AS nombre_questions,
            ${pointsObtenus('p')}, ${pointsTotal('p.quiz_id')},
            p.terminee_le
     FROM partie p
     JOIN quiz z ON z.id = p.quiz_id
     LEFT JOIN utilisateur u ON u.id = p.joueur_id
     WHERE p.jeton_partage = $1 AND p.terminee_le IS NOT NULL AND z.mode <> 'EXAMEN'`,
    [jeton]
  );
  return rows[0] ?? null;
}

// RG-14 : la meilleure partie de chaque joueur inscrit ; ni invités, ni scores retirés, ni comptes désactivés
export async function classementQuiz(quizId) {
  const { rows } = await requete(
    `SELECT u.pseudo, u.avatar, m.score, m.duree_secondes, m.terminee_le,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = m.id AND correcte) AS bonnes_reponses,
            (SELECT count(*)::int FROM question WHERE quiz_id = $1 AND type <> 'SONDAGE') AS nombre_questions
     FROM (
       SELECT DISTINCT ON (p.joueur_id) p.id, p.joueur_id, p.score, p.duree_secondes, p.terminee_le
       FROM partie p
       WHERE p.quiz_id = $1 AND p.joueur_id IS NOT NULL AND p.session_id IS NULL
         AND p.terminee_le IS NOT NULL AND p.retiree_du_classement = false
       ORDER BY p.joueur_id, p.score DESC, p.duree_secondes ASC
     ) m
     JOIN utilisateur u ON u.id = m.joueur_id AND u.actif
     ORDER BY m.score DESC, m.duree_secondes ASC
     LIMIT 50`,
    [quizId]
  );
  return rows;
}
// Classement général : pour chaque joueur, la somme de sa meilleure partie sur chaque quiz publié (RG-14)
export async function classementGeneral() {
  const { rows } = await requete(
    `SELECT u.pseudo, u.avatar, sum(m.score)::int AS score, count(*)::int AS quiz_joues
     FROM (
       SELECT DISTINCT ON (p.joueur_id, p.quiz_id) p.joueur_id, p.score
       FROM partie p
       JOIN quiz z ON z.id = p.quiz_id AND z.statut = 'PUBLIE' AND z.mode = 'PUBLIC'
       WHERE p.joueur_id IS NOT NULL AND p.session_id IS NULL
         AND p.terminee_le IS NOT NULL AND p.retiree_du_classement = false
       ORDER BY p.joueur_id, p.quiz_id, p.score DESC
     ) m
     JOIN utilisateur u ON u.id = m.joueur_id AND u.actif
     GROUP BY u.id, u.pseudo, u.avatar
     ORDER BY score DESC, u.pseudo
     LIMIT 20`
  );
  return rows;
}

// ---------- Examens ----------

// Exclure : l'incident est noté, la partie s'arrête là (son score reste celui du moment).
// Sans effet sur une partie déjà terminée : renvoie false.
export async function exclurePartie(partieId, type, c = base) {
  const { rowCount } = await c.query(
    `UPDATE partie SET
       exclue_le = now(), terminee_le = now(), question_envoyee_le = NULL,
       duree_secondes = EXTRACT(EPOCH FROM (now() - commencee_le))::int
     WHERE id = $1 AND terminee_le IS NULL`,
    [partieId]
  );
  if (rowCount > 0) await c.query('INSERT INTO incident (partie_id, type, exclusion) VALUES ($1, $2, true)', [partieId, type]);
  return rowCount > 0;
}

// Une simple alerte (session libre, tentative de copie) : notée pour le professeur, sans exclure.
// Pas plus d'une alerte du même type toutes les 3 secondes (un départ déclenche souvent plusieurs événements).
export async function noterAlerte(partieId, type, c = base) {
  const { rowCount } = await c.query(
    `INSERT INTO incident (partie_id, type)
     SELECT $1, $2::varchar FROM partie p
     WHERE p.id = $1 AND p.terminee_le IS NULL
       AND NOT EXISTS (SELECT 1 FROM incident i WHERE i.partie_id = $1 AND i.type = $2::varchar AND i.survenu_le > now() - interval '3 seconds')`,
    [partieId, type]
  );
  return rowCount > 0;
}

// Un examen ouvert que cet élève a le droit de passer, avec ses parties déjà commencées
export async function examenDeLEleve(quizId, eleveId, c = base) {
  const { rows: [examen] } = await c.query(
    `SELECT z.id, z.titre, z.image, z.statut, e.tentatives
     FROM quiz z JOIN examen_eleve e ON e.quiz_id = z.id AND e.eleve_id = $2
     WHERE z.id = $1 AND z.mode = 'EXAMEN'`,
    [quizId, eleveId]
  );
  if (!examen) return null;
  const { rows: parties } = await c.query(
    'SELECT id, terminee_le, exclue_le FROM partie WHERE quiz_id = $1 AND joueur_id = $2 ORDER BY commencee_le',
    [quizId, eleveId]
  );
  return { ...examen, parties };
}

// ---------- Sessions en direct ----------

export async function trouverSessionOuverte(code) {
  const { rows } = await requete(
    `SELECT s.id, s.code, s.surveillee, s.appareils, s.lancee_le, s.retardataires, s.ordre_aleatoire, s.sans_correction, z.id AS quiz_id, z.titre,
            s.devoir, s.echeance, COALESCE(s.devoir AND s.echeance < now(), false) AS delai_depasse,
            s.classe_id, (SELECT nom FROM classe WHERE id = s.classe_id) AS classe,
            (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = z.id) AS duree_totale,
            (z.mode = 'EXAMEN' OR s.sans_correction) AS examen, u.pseudo AS hote,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions
     FROM session s JOIN quiz z ON z.id = s.quiz_id JOIN utilisateur u ON u.id = s.hote_id
     WHERE s.code = $1 AND s.ouverte`,
    [code]
  );
  return rows[0] ?? null;
}

// Rejoindre la salle d'attente : null si le nom est déjà pris dans la session
// demande : entré après le lancement, il attend que le professeur l'accepte
export async function creerParticipant(sessionId, nom, appareil, demande = false) {
  try {
    const { rows } = await requete(
      `INSERT INTO participant (session_id, nom, appareil, acces, acces_demande_le)
       VALUES ($1, $2, $3, CASE WHEN $4::boolean THEN 'EN_ATTENTE' END, CASE WHEN $4::boolean THEN now() END) RETURNING id`,
      [sessionId, nom, appareil, demande]
    );
    return rows[0].id;
  } catch (err) {
    if (err.code === '23505') return null;
    throw err;
  }
}

// Un participant et tout ce qu'il faut savoir de sa session
export async function chargerParticipant(id) {
  const { rows } = await requete(
    `SELECT pa.id, pa.nom, pa.appareil, pa.avatar, pa.partie_id, pa.session_id,
            s.code, s.ouverte, s.lancee_le, s.surveillee, s.appareils, s.quiz_id, s.avertissements, s.en_pause_le,
            pa.retour_demande_le, pa.retour_decision, pa.reprise_autorisee, s.hote_vu_le, pa.acces, s.retardataires,
            s.devoir, CASE WHEN s.devoir AND s.echeance IS NOT NULL THEN GREATEST(s.echeance, pa.echeance) END AS echeance, COALESCE(CASE WHEN s.devoir AND s.echeance IS NOT NULL THEN GREATEST(s.echeance, pa.echeance) END < now(), false) AS delai_depasse,
            s.classe_id, (SELECT nom FROM classe WHERE id = s.classe_id) AS classe,
            s.ordre_aleatoire, s.sans_correction, z.titre, z.image, (z.mode = 'EXAMEN' OR s.sans_correction) AS examen, u.pseudo AS hote,
            (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = z.id) AS duree_totale,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions,
            pt.terminee_le, pt.exclue_le, pt.score,
            (SELECT type FROM incident WHERE partie_id = pt.id ORDER BY survenu_le DESC LIMIT 1) AS dernier_incident
     FROM participant pa
     JOIN session s ON s.id = pa.session_id
     JOIN quiz z ON z.id = s.quiz_id
     JOIN utilisateur u ON u.id = s.hote_id
     LEFT JOIN partie pt ON pt.id = pa.partie_id
     WHERE pa.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

// Ce que les participants voient les uns des autres : nom, personnage, réaction récente, avancement
export async function salle(sessionId) {
  const { rows } = await requete(
    `SELECT pa.nom, pa.avatar,
            CASE WHEN pa.reaction_le > now() - interval '4 seconds' THEN pa.reaction END AS reaction,
            CASE WHEN pa.reaction_le > now() - interval '4 seconds' THEN pa.reaction_le END AS reaction_le,
            p.id IS NOT NULL AS commence, p.terminee_le IS NOT NULL AS termine, p.exclue_le IS NOT NULL AS exclu,
            COALESCE(p.score, 0) AS score,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id) AS repondues
     FROM participant pa
     LEFT JOIN partie p ON p.id = pa.partie_id
     WHERE pa.session_id = $1 AND pa.acces IS NULL          -- ceux qui attendent l'accord du professeur ne sont pas encore là
     ORDER BY p.id IS NULL, p.exclue_le IS NOT NULL, p.score DESC NULLS LAST, p.duree_secondes NULLS LAST, pa.rejoint_le`,
    [sessionId]
  );
  return rows;
}

// Changer de personnage : seulement tant que le test n'a pas commencé pour lui
export async function changerAvatar(participantId, avatar) {
  const { rowCount } = await requete(
    'UPDATE participant SET avatar = $2 WHERE id = $1 AND partie_id IS NULL', [participantId, avatar]
  );
  return rowCount > 0;
}

// Une réaction au plus par seconde et par participant
export async function reagir(participantId, reaction) {
  await requete(
    `UPDATE participant SET reaction = $2, reaction_le = now()
     WHERE id = $1 AND (reaction_le IS NULL OR reaction_le < now() - interval '1 second')`,
    [participantId, reaction]
  );
}

export async function lierPartie(participantId, partieId) {
  await requete('UPDATE participant SET partie_id = $2 WHERE id = $1', [participantId, partieId]);
}

// Le participant est là : son navigateur vient de se manifester
// Au plus une écriture toutes les 3 secondes par élève : avec 130 élèves qui interrogent chaque seconde,
// la base n'écrit plus 130 lignes par seconde pour rien (« en ligne » se juge sur plusieurs secondes)
export async function signeDeVie(participantId) {
  await requete(
    `UPDATE participant SET vu_le = now() WHERE id = $1 AND (vu_le IS NULL OR vu_le < now() - interval '3 seconds')`,
    [participantId]
  );
}

// Le pouls pendant le test : signe de vie + où en est sa partie (temps restant, question en cours)
export async function pouls(participantId) {
  const { rows } = await requete(
    `UPDATE participant pa SET vu_le = now()
     FROM session s
     WHERE pa.id = $1 AND s.id = pa.session_id
     RETURNING pa.partie_id, pa.session_id, s.ouverte, s.lancee_le, s.temps_ajoute, s.temps_ajoute_le, s.en_pause_le, s.hote_vu_le,
               s.devoir, CASE WHEN s.devoir AND s.echeance IS NOT NULL THEN GREATEST(s.echeance, pa.echeance) END AS echeance, COALESCE(CASE WHEN s.devoir AND s.echeance IS NOT NULL THEN GREATEST(s.echeance, pa.echeance) END < now(), false) AS delai_depasse`,
    [participantId]
  );
  const p = rows[0];
  if (!p) return null;
  if (!p.partie_id) return { ...p, partie: null };
  const { rows: parties } = await requete(
    `SELECT p.id, p.quiz_id, p.terminee_le, p.exclue_le, s.ordre_aleatoire = false AS direct,
            EXTRACT(EPOCH FROM (COALESCE(s.en_pause_le, now()) - p.question_envoyee_le)) AS ecoule,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id) AS repondues
     FROM partie p JOIN quiz z ON z.id = p.quiz_id JOIN session s ON s.id = p.session_id WHERE p.id = $1`,
    [p.partie_id]
  );
  return { ...p, partie: parties[0] ?? null };
}

// Les écarts (hors copie) déjà notés pour cette partie, et le plus récent
export async function ecarts(partieId) {
  const { rows } = await requete(
    `SELECT count(*)::int AS nombre, max(survenu_le) > now() - interval '5 seconds' AS recent
     FROM incident WHERE partie_id = $1 AND type <> 'COPIE'`,
    [partieId]
  );
  return rows[0];
}

// Après un retour accepté, la reprise n'est permise qu'une fois
export async function consommerReprise(participantId) {
  const { rowCount } = await requete(
    'UPDATE participant SET reprise_autorisee = false WHERE id = $1 AND reprise_autorisee', [participantId]
  );
  return rowCount > 0;
}

export async function demanderRetour(participantId) {
  const { rowCount } = await requete(
    `UPDATE participant pa SET retour_demande_le = now()
     FROM partie p, session s
     WHERE pa.id = $1 AND p.id = pa.partie_id AND s.id = pa.session_id
       AND p.exclue_le IS NOT NULL AND s.ouverte AND pa.retour_demande_le IS NULL`,
    [participantId]
  );
  return rowCount > 0;
}
