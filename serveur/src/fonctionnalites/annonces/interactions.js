// Les réactions (j'aime, je n'aime pas) et les commentaires sur les annonces du site
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requete } from '../../db.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerRole } from '../../middlewares/droits.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const connecte = exigerRole('JOUEUR', 'CREATEUR', 'ADMIN');

// Pas de rafale de commentaires : 10 par 10 minutes et par compte
const limiteCommentaires = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.utilisateur.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop de commentaires, réessayez dans quelques minutes' },
});

// Une annonce active (sinon 404 : on ne réagit pas à une annonce masquée)
async function annonceActive(id) {
  if (typeof id !== 'string' || !UUID.test(id)) throw new ErreurApi(404, 'Annonce introuvable');
  const { rows } = await requete('SELECT id FROM annonce WHERE id = $1 AND active', [id]);
  if (!rows[0]) throw new ErreurApi(404, 'Annonce introuvable');
}

async function interactions(annonceId, utilisateur) {
  const [{ rows: [compte] }, { rows: commentaires }] = await Promise.all([
    requete(
      `SELECT count(*) FILTER (WHERE valeur = 1)::int AS jaime, count(*) FILTER (WHERE valeur = -1)::int AS jaime_pas,
              (SELECT valeur FROM reaction_annonce WHERE annonce_id = $1 AND utilisateur_id = $2) AS ma_reaction
       FROM reaction_annonce WHERE annonce_id = $1`,
      [annonceId, utilisateur?.id ?? null]
    ),
    requete(
      `SELECT c.id, c.texte, c.cree_le, u.pseudo AS auteur, u.role AS role_auteur,
              (c.auteur_id = $2 OR $3) AS supprimable
       FROM commentaire_annonce c JOIN utilisateur u ON u.id = c.auteur_id
       WHERE c.annonce_id = $1 AND u.actif
       ORDER BY c.cree_le LIMIT 200`,
      [annonceId, utilisateur?.id ?? null, utilisateur?.role === 'ADMIN']
    ),
  ]);
  return { jaime: compte.jaime, jaimePas: compte.jaime_pas, maReaction: compte.ma_reaction ?? 0, commentaires };
}

export const routesInteractions = Router();

// Les compteurs de toutes les annonces actives (pour les afficher sans ouvrir les commentaires)
routesInteractions.get('/annonces/interactions', async (req, res) => {
  const { rows } = await requete(
    `SELECT a.id,
            (SELECT count(*)::int FROM reaction_annonce WHERE annonce_id = a.id AND valeur = 1) AS jaime,
            (SELECT count(*)::int FROM reaction_annonce WHERE annonce_id = a.id AND valeur = -1) AS jaime_pas,
            (SELECT count(*)::int FROM commentaire_annonce c JOIN utilisateur u ON u.id = c.auteur_id WHERE c.annonce_id = a.id AND u.actif) AS commentaires,
            (SELECT valeur FROM reaction_annonce WHERE annonce_id = a.id AND utilisateur_id = $1) AS ma_reaction
     FROM annonce a WHERE a.active`,
    [req.utilisateur?.id ?? null]
  );
  res.json(rows.map((r) => ({ ...r, ma_reaction: r.ma_reaction ?? 0 })));
});

routesInteractions.get('/annonces/:id/interactions', async (req, res) => {
  await annonceActive(req.params.id);
  res.json(await interactions(req.params.id, req.utilisateur));
});

// valeur : 1 (j'aime), -1 (je n'aime pas) ou 0 (retirer sa réaction)
routesInteractions.put('/annonces/:id/reaction', connecte, async (req, res) => {
  await annonceActive(req.params.id);
  const valeur = req.body?.valeur;
  if (![1, -1, 0].includes(valeur)) throw new ErreurApi(400, 'valeur : 1, -1 ou 0');
  if (valeur === 0) {
    await requete('DELETE FROM reaction_annonce WHERE annonce_id = $1 AND utilisateur_id = $2', [req.params.id, req.utilisateur.id]);
  } else {
    await requete(
      `INSERT INTO reaction_annonce (annonce_id, utilisateur_id, valeur) VALUES ($1, $2, $3)
       ON CONFLICT (annonce_id, utilisateur_id) DO UPDATE SET valeur = EXCLUDED.valeur, le = now()`,
      [req.params.id, req.utilisateur.id, valeur]
    );
  }
  res.json(await interactions(req.params.id, req.utilisateur));
});

routesInteractions.post('/annonces/:id/commentaires', connecte, limiteCommentaires, async (req, res) => {
  await annonceActive(req.params.id);
  const texte = typeof req.body?.texte === 'string' ? req.body.texte.trim() : '';
  if (texte.length < 2) throw new ErreurApi(400, 'Le commentaire : 2 caractères au moins');
  if (texte.length > 1000) throw new ErreurApi(400, 'Le commentaire : 1000 caractères au plus');
  await requete('INSERT INTO commentaire_annonce (annonce_id, auteur_id, texte) VALUES ($1, $2, $3)', [req.params.id, req.utilisateur.id, texte]);
  res.status(201).json(await interactions(req.params.id, req.utilisateur));
});

// L'auteur efface son commentaire ; l'administration efface n'importe lequel (modération)
routesInteractions.delete('/annonces/:id/commentaires/:commentaireId', connecte, async (req, res) => {
  const { commentaireId } = req.params;
  if (!UUID.test(commentaireId)) throw new ErreurApi(404, 'Commentaire introuvable');
  const { rowCount } = await requete(
    'DELETE FROM commentaire_annonce WHERE id = $1 AND annonce_id = $2 AND (auteur_id = $3 OR $4)',
    [commentaireId, req.params.id, req.utilisateur.id, req.utilisateur.role === 'ADMIN']
  );
  if (rowCount === 0) throw new ErreurApi(404, 'Commentaire introuvable');
  res.status(204).end();
});
