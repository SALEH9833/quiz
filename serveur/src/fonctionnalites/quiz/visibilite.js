// La visibilité d'un quiz, décidée par son professeur :
// - un quiz publié devient privé (hors du catalogue, des classements, des pages publiques et des cours,
//   toujours utilisable en classe : sessions, devoirs) puis redevient public, sans nouvelle vérification ;
// - un examen fermé peut être rendu public : on en fait une copie, publiée tout de suite si la vérification
//   automatique passe (sinon elle reste en brouillon, à corriger) ; l'examen et ses résultats restent intacts.
import { Router } from 'express';
import { requete, transaction } from '../../db.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerRole } from '../../middlewares/droits.js';
import { prevenirAbonnes } from '../profils/profils.js';
import { verifierQuiz } from './verification.js';
import { publierQuiz } from './quiz.depot.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function quizDuProf(id, professeurId) {
  if (!UUID.test(id)) throw new ErreurApi(404, 'Quiz introuvable');
  const { rows: [q] } = await requete(
    `SELECT id, statut, mode, (SELECT id FROM quiz c WHERE c.copie_de = quiz.id LIMIT 1) AS copie
     FROM quiz WHERE id = $1 AND createur_id = $2`,
    [id, professeurId]
  );
  if (!q) throw new ErreurApi(404, 'Quiz introuvable');
  return q;
}

export const routesVisibilite = Router();
const prof = Router();
prof.use(exigerRole('CREATEUR', 'ADMIN'));

// { prive: true } : le quiz publié sort des pages publiques ; { prive: false } : il y revient
prof.put('/quiz/:id/visibilite', async (req, res) => {
  const prive = req.body?.prive;
  if (typeof prive !== 'boolean') throw new ErreurApi(400, 'prive : vrai ou faux');
  const q = await quizDuProf(req.params.id, req.utilisateur.id);
  if (q.mode === 'EXAMEN') throw new ErreurApi(409, 'Un examen est déjà privé : pour le rendre public, fermez-le puis « Rendre public »');
  if (q.statut !== 'PUBLIE') throw new ErreurApi(409, 'Seul un quiz publié peut changer de visibilité');
  const { rows: [r] } = await requete(
    'UPDATE quiz SET mode = $2 WHERE id = $1 RETURNING id, mode, statut',
    [q.id, prive ? 'PRIVE' : 'PUBLIC']
  );
  res.json({ ...r, prive: r.mode === 'PRIVE' });
});

// Un examen fermé devient un quiz public (une copie) : publiée si elle est prête, sinon laissée en brouillon
prof.post('/examens/:id/rendre-public', async (req, res) => {
  const examen = await quizDuProf(req.params.id, req.utilisateur.id);
  if (examen.mode !== 'EXAMEN') throw new ErreurApi(404, 'Examen introuvable');
  if (examen.statut !== 'ARCHIVE') throw new ErreurApi(409, 'Fermez d’abord l’examen : on le rend public une fois passé');
  if (examen.copie) throw new ErreurApi(409, 'Cet examen a déjà sa version publique : retrouvez-la dans « Mes quiz »', 'DEJA_PUBLIC');
  const copie = await transaction(async (client) => {
    const { rows: [nouveau] } = await client.query(
      `INSERT INTO quiz (createur_id, categorie_id, titre, description, niveau, image, mode, statut, publie_le, copie_de)
       SELECT createur_id, categorie_id, titre, description, niveau, image, 'PUBLIC', 'BROUILLON', NULL, id
       FROM quiz WHERE id = $1 AND createur_id = $2
       RETURNING id, statut`,
      [examen.id, req.utilisateur.id]
    );
    // Les questions, dans le même ordre, puis leurs réponses (retrouvées par le numéro de la question)
    await client.query(
      `INSERT INTO question (quiz_id, ordre, enonce, type, image, extrait_code, explication, temps, marge, bareme)
       SELECT $2, ordre, enonce, type, image, extrait_code, explication, temps, marge, bareme
       FROM question WHERE quiz_id = $1 ORDER BY ordre`,
      [examen.id, nouveau.id]
    );
    await client.query(
      `INSERT INTO reponse (question_id, texte, est_correcte, rang, image)
       SELECT nq.id, r.texte, r.est_correcte, r.rang, r.image
       FROM question aq JOIN reponse r ON r.question_id = aq.id
       JOIN question nq ON nq.quiz_id = $2 AND nq.ordre = aq.ordre
       WHERE aq.quiz_id = $1 ORDER BY aq.ordre, r.id`,
      [examen.id, nouveau.id]
    );
    return nouveau;
  });
  const brouillon = await requete(`SELECT id, titre, description, categorie_id FROM quiz WHERE id = $1`, [copie.id]);
  const problemes = await verifierQuiz(brouillon.rows[0]);
  if (problemes.length) return res.status(201).json({ quizId: copie.id, statut: 'BROUILLON', problemes });
  const publie = await publierQuiz(copie.id);
  prevenirAbonnes(copie.id).catch((err) => console.error('Abonnés non prévenus :', err.message));
  res.status(201).json({ quizId: copie.id, statut: publie.statut, problemes: [] });
});

routesVisibilite.use('/createur', prof);
