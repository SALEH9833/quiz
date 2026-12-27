// La discussion de classe et les signalements.
// Discussion de classe : un fil commun aux élèves d'une classe et à leur professeur. Le professeur la ferme
// (par exemple pendant un examen) et efface un message ; chacun efface les siens.
// Signalement : n'importe quel message reçu (privé ou de classe) peut être signalé à l'administration.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requete } from '../../db.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerRole } from '../../middlewares/droits.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const connecte = exigerRole('JOUEUR', 'CREATEUR', 'ADMIN');
const limite = (limit, message) => rateLimit({
  windowMs: 10 * 60 * 1000, limit, keyGenerator: (req) => req.utilisateur.id,
  standardHeaders: 'draft-7', legacyHeaders: false, skip: () => config.sansLimites, message: { erreur: message },
});
const limiteDiscussion = limite(60, 'Trop de messages, attendez quelques minutes');
const limiteSignalements = limite(10, 'Trop de signalements, attendez quelques minutes');

function id(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(404, '{nom} introuvable', undefined, { nom });
  return valeur;
}
function texte(valeur, max) {
  const t = typeof valeur === 'string' ? valeur.trim() : '';
  if (!t) throw new ErreurApi(400, 'Le message : vide');
  if (t.length > max) throw new ErreurApi(400, 'Le message : {max} caractères au plus', undefined, { max });
  return t;
}

// La classe, si l'utilisateur en est membre (élève) ou en est le professeur ; sinon 404
async function classeDe(utilisateur, classeId) {
  id(classeId, 'Classe');
  const { rows: [c] } = await requete(
    `SELECT c.id, c.nom, c.discussion_ouverte, c.professeur_id = $2 AS prof
     FROM classe c WHERE c.id = $1
       AND (c.professeur_id = $2 OR EXISTS (SELECT 1 FROM classe_eleve ce WHERE ce.classe_id = c.id AND ce.eleve_id = $2))`,
    [classeId, utilisateur.id]
  );
  if (!c) throw new ErreurApi(404, 'Classe introuvable');
  return c;
}

export const routesDiscussions = Router();

// Les discussions de classe de l'utilisateur (élève : la sienne ; professeur : les siennes), avec les non lus
routesDiscussions.get('/discussions', connecte, async (req, res) => {
  const { rows } = await requete(
    `SELECT c.id, c.nom, c.discussion_ouverte, c.professeur_id = $1 AS prof,
            (SELECT mc.texte FROM message_classe mc WHERE mc.classe_id = c.id AND NOT mc.efface ORDER BY mc.envoye_le DESC LIMIT 1) AS dernier_texte,
            (SELECT mc.envoye_le FROM message_classe mc WHERE mc.classe_id = c.id ORDER BY mc.envoye_le DESC LIMIT 1) AS dernier_le,
            COALESCE((SELECT count(*)::int FROM message_classe mc
                      WHERE mc.classe_id = c.id AND mc.envoye_le > ce.discussion_vue_le AND mc.auteur_id <> $1 AND NOT mc.efface), 0) AS non_lus,
            (SELECT count(*)::int FROM classe_eleve x WHERE x.classe_id = c.id) AS membres
     FROM classe c LEFT JOIN classe_eleve ce ON ce.classe_id = c.id AND ce.eleve_id = $1
     WHERE c.professeur_id = $1 OR ce.eleve_id IS NOT NULL
     ORDER BY dernier_le DESC NULLS LAST, c.nom`,
    [req.utilisateur.id]
  );
  res.json(rows);
});

// Le fil d'une classe (les 150 derniers messages) ; pour un élève, tout devient lu
routesDiscussions.get('/discussions/:id', connecte, async (req, res) => {
  const c = await classeDe(req.utilisateur, req.params.id);
  const { rows } = await requete(
    `SELECT * FROM (
       SELECT mc.id, CASE WHEN mc.efface THEN NULL ELSE mc.texte END AS texte, mc.efface, mc.envoye_le,
              u.id AS auteur_id, u.pseudo AS auteur, u.avatar AS avatar_auteur, u.role AS role_auteur, mc.auteur_id = $2 AS de_moi
       FROM message_classe mc JOIN utilisateur u ON u.id = mc.auteur_id
       WHERE mc.classe_id = $1 ORDER BY mc.envoye_le DESC LIMIT 150
     ) d ORDER BY envoye_le`,
    [c.id, req.utilisateur.id]
  );
  await requete('UPDATE classe_eleve SET discussion_vue_le = now() WHERE classe_id = $1 AND eleve_id = $2', [c.id, req.utilisateur.id]);
  res.json({ classe: { id: c.id, nom: c.nom, ouverte: c.discussion_ouverte, prof: c.prof }, messages: rows });
});

routesDiscussions.post('/discussions/:id', connecte, limiteDiscussion, async (req, res) => {
  const c = await classeDe(req.utilisateur, req.params.id);
  if (!c.discussion_ouverte && !c.prof) throw new ErreurApi(409, 'Le professeur a fermé la discussion pour l’instant');
  const t = texte(req.body?.texte, 2000);
  const { rows: [m] } = await requete(
    'INSERT INTO message_classe (classe_id, auteur_id, texte) VALUES ($1, $2, $3) RETURNING id, texte, envoye_le',
    [c.id, req.utilisateur.id, t]
  );
  res.status(201).json(m);
});

// Effacer un message : le sien, ou n'importe lequel pour le professeur de la classe (modération)
routesDiscussions.delete('/discussions/:id/messages/:messageId', connecte, async (req, res) => {
  const c = await classeDe(req.utilisateur, req.params.id);
  id(req.params.messageId, 'Message');
  const { rowCount } = await requete(
    'UPDATE message_classe SET efface = true WHERE id = $1 AND classe_id = $2 AND (auteur_id = $3 OR $4)',
    [req.params.messageId, c.id, req.utilisateur.id, c.prof]
  );
  if (rowCount === 0) throw new ErreurApi(404, 'Message introuvable');
  res.status(204).end();
});

// Le professeur ouvre ou ferme la discussion de sa classe
routesDiscussions.patch('/createur/classes/:id/discussion', exigerRole('CREATEUR', 'ADMIN'), async (req, res) => {
  id(req.params.id, 'Classe');
  if (typeof req.body?.ouverte !== 'boolean') throw new ErreurApi(400, 'ouverte : vrai ou faux');
  const { rows: [c] } = await requete(
    'UPDATE classe SET discussion_ouverte = $3 WHERE id = $1 AND professeur_id = $2 RETURNING id, discussion_ouverte',
    [req.params.id, req.utilisateur.id, req.body.ouverte]
  );
  if (!c) throw new ErreurApi(404, 'Classe introuvable');
  res.json({ ouverte: c.discussion_ouverte });
});

// ---------- Signalements ----------

// Signaler un message reçu : un message privé qui nous est adressé, ou un message de notre classe
routesDiscussions.post('/signalements', connecte, limiteSignalements, async (req, res) => {
  const { messageId, messageClasseId } = req.body ?? {};
  const motif = typeof req.body?.motif === 'string' ? req.body.motif.trim() : '';
  if (motif.length < 3 || motif.length > 300) throw new ErreurApi(400, 'Le motif : 3 à 300 caractères');
  if (Boolean(messageId) === Boolean(messageClasseId)) throw new ErreurApi(400, 'Un message à signaler');
  if (messageId) {
    id(messageId, 'Message');
    const { rows } = await requete('SELECT 1 FROM message WHERE id = $1 AND destinataire_id = $2', [messageId, req.utilisateur.id]);
    if (!rows[0]) throw new ErreurApi(404, 'Message introuvable');
  } else {
    id(messageClasseId, 'Message');
    const { rows: [m] } = await requete('SELECT classe_id, auteur_id FROM message_classe WHERE id = $1', [messageClasseId]);
    if (!m || m.auteur_id === req.utilisateur.id) throw new ErreurApi(404, 'Message introuvable');
    await classeDe(req.utilisateur, m.classe_id);
  }
  await requete(
    `INSERT INTO signalement (auteur_id, message_id, message_classe_id, motif) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
    [req.utilisateur.id, messageId ?? null, messageClasseId ?? null, motif]
  );
  res.status(201).json({ message: 'Merci : l’administration va regarder ce message.' });
});

// L'administration : les signalements (à traiter d'abord), avec le message et son auteur
routesDiscussions.get('/admin/signalements', exigerRole('ADMIN'), async (req, res) => {
  const { rows } = await requete(
    `SELECT s.id, s.motif, s.traite, s.cree_le, r.pseudo AS signale_par,
            COALESCE(m.texte, mc.texte) AS texte, COALESCE(m.envoye_le, mc.envoye_le) AS envoye_le,
            a.id AS auteur_id, a.pseudo AS auteur, a.actif AS auteur_actif, mc.efface,
            CASE WHEN m.id IS NOT NULL THEN 'PRIVE' ELSE 'CLASSE' END AS type, c.nom AS classe,
            s.message_id, s.message_classe_id
     FROM signalement s JOIN utilisateur r ON r.id = s.auteur_id
     LEFT JOIN message m ON m.id = s.message_id
     LEFT JOIN message_classe mc ON mc.id = s.message_classe_id
     LEFT JOIN classe c ON c.id = mc.classe_id
     JOIN utilisateur a ON a.id = COALESCE(m.expediteur_id, mc.auteur_id)
     ORDER BY s.traite, s.cree_le DESC LIMIT 300`
  );
  res.json(rows);
});

// Traiter un signalement : le classer, et effacer le message si besoin
routesDiscussions.patch('/admin/signalements/:id', exigerRole('ADMIN'), async (req, res) => {
  id(req.params.id, 'Signalement');
  const effacer = req.body?.effacerMessage === true;
  const { rows: [s] } = await requete('UPDATE signalement SET traite = true WHERE id = $1 RETURNING message_id, message_classe_id', [req.params.id]);
  if (!s) throw new ErreurApi(404, 'Signalement introuvable');
  if (effacer && s.message_classe_id) await requete('UPDATE message_classe SET efface = true WHERE id = $1', [s.message_classe_id]);
  if (effacer && s.message_id) await requete(`UPDATE message SET texte = '(message effacé par l’administration)' WHERE id = $1`, [s.message_id]);
  res.json({ traite: true });
});
