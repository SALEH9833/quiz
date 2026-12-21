// Les réactions (j'aime, je n'aime pas) et les commentaires sur les annonces du site.
// Avec ou sans compte : un visiteur est reconnu par son cookie « visiteur » (voir ../visiteur.js).
import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { requete } from '../../db.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { auteur, lireVisiteur, nomVisiteur, refuserLiens } from '../visiteur.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Un compte est limité par compte ; un visiteur par adresse IP (vider ses cookies ne remet pas le compteur à zéro)
const cle = (req) => (req.utilisateur ? `u:${req.utilisateur.id}` : `ip:${ipKeyGenerator(req.ip)}`);
const limite = (limit, message) => rateLimit({
  windowMs: 10 * 60 * 1000,
  limit,
  keyGenerator: cle,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: message },
});
const limiteCommentaires = limite(10, 'Trop de commentaires, réessayez dans quelques minutes');
const limiteReactions = limite(60, 'Trop de réactions, réessayez dans quelques minutes');

// Une annonce active (sinon 404 : on ne réagit pas à une annonce masquée).
// pourReagir : l'annonce doit aussi permettre les réactions (sinon c'est seulement une information).
async function annonceActive(id, pourReagir = false) {
  if (typeof id !== 'string' || !UUID.test(id)) throw new ErreurApi(404, 'Annonce introuvable');
  const { rows } = await requete('SELECT id, reactions FROM annonce WHERE id = $1 AND active', [id]);
  if (!rows[0]) throw new ErreurApi(404, 'Annonce introuvable');
  if (pourReagir && !rows[0].reactions) throw new ErreurApi(403, 'Cette annonce est une information : pas de réaction ni de commentaire');
}

// Qui regarde : son compte, ou son cookie de visiteur (pour retrouver sa réaction et ses commentaires)
function qui(req) {
  return { utilisateurId: req.utilisateur?.id ?? null, visiteur: req.utilisateur ? null : lireVisiteur(req) };
}

async function interactions(annonceId, req) {
  const q = qui(req);
  const [{ rows: [compte] }, { rows: commentaires }] = await Promise.all([
    requete(
      `SELECT count(*) FILTER (WHERE valeur = 1)::int AS jaime, count(*) FILTER (WHERE valeur = -1)::int AS jaime_pas,
              (SELECT valeur FROM reaction_annonce WHERE annonce_id = $1
                 AND (utilisateur_id = $2 OR visiteur = $3) LIMIT 1) AS ma_reaction
       FROM reaction_annonce WHERE annonce_id = $1`,
      [annonceId, q.utilisateurId, q.visiteur]
    ),
    requete(
      `SELECT c.id, c.texte, c.cree_le, coalesce(u.pseudo, c.nom, 'Visiteur') AS auteur, u.avatar AS avatar_auteur,
              CASE WHEN u.id IS NULL THEN 'VISITEUR' ELSE u.role END AS role_auteur,
              (c.auteur_id = $2 OR c.visiteur = $3 OR $4) IS TRUE AS supprimable
       FROM commentaire_annonce c LEFT JOIN utilisateur u ON u.id = c.auteur_id
       WHERE c.annonce_id = $1 AND (u.actif OR c.auteur_id IS NULL)
       ORDER BY c.cree_le LIMIT 200`,
      [annonceId, q.utilisateurId, q.visiteur, req.utilisateur?.role === 'ADMIN']
    ),
  ]);
  return { jaime: compte.jaime, jaimePas: compte.jaime_pas, maReaction: compte.ma_reaction ?? 0, commentaires };
}

export const routesInteractions = Router();

// Les compteurs de toutes les annonces actives (pour les afficher sans ouvrir les commentaires)
routesInteractions.get('/annonces/interactions', async (req, res) => {
  const q = qui(req);
  const { rows } = await requete(
    `SELECT a.id,
            (SELECT count(*)::int FROM reaction_annonce WHERE annonce_id = a.id AND valeur = 1) AS jaime,
            (SELECT count(*)::int FROM reaction_annonce WHERE annonce_id = a.id AND valeur = -1) AS jaime_pas,
            (SELECT count(*)::int FROM commentaire_annonce c LEFT JOIN utilisateur u ON u.id = c.auteur_id
               WHERE c.annonce_id = a.id AND (u.actif OR c.auteur_id IS NULL)) AS commentaires,
            (SELECT valeur FROM reaction_annonce WHERE annonce_id = a.id AND (utilisateur_id = $1 OR visiteur = $2) LIMIT 1) AS ma_reaction
     FROM annonce a WHERE a.active AND a.reactions`,
    [q.utilisateurId, q.visiteur]
  );
  res.json(rows.map((r) => ({ ...r, ma_reaction: r.ma_reaction ?? 0 })));
});

routesInteractions.get('/annonces/:id/interactions', async (req, res) => {
  await annonceActive(req.params.id);
  res.json(await interactions(req.params.id, req));
});

// valeur : 1 (j'aime), -1 (je n'aime pas) ou 0 (retirer sa réaction). Avec ou sans compte.
routesInteractions.put('/annonces/:id/reaction', limiteReactions, async (req, res) => {
  await annonceActive(req.params.id, true);
  const valeur = req.body?.valeur;
  if (![1, -1, 0].includes(valeur)) throw new ErreurApi(400, 'valeur : 1, -1 ou 0');
  const a = auteur(req, res);
  const colonne = a.utilisateurId ? 'utilisateur_id' : 'visiteur';
  const id = a.utilisateurId ?? a.visiteur;
  if (valeur === 0) {
    await requete(`DELETE FROM reaction_annonce WHERE annonce_id = $1 AND ${colonne} = $2`, [req.params.id, id]);
  } else {
    await requete(
      `INSERT INTO reaction_annonce (annonce_id, ${colonne}, valeur) VALUES ($1, $2, $3)
       ON CONFLICT (annonce_id, ${colonne}) WHERE ${colonne} IS NOT NULL DO UPDATE SET valeur = EXCLUDED.valeur, le = now()`,
      [req.params.id, id, valeur]
    );
  }
  res.json(await interactions(req.params.id, req));
});

// Un commentaire. Sans compte : un nom facultatif, et pas de lien.
routesInteractions.post('/annonces/:id/commentaires', limiteCommentaires, async (req, res) => {
  await annonceActive(req.params.id, true);
  const texte = typeof req.body?.texte === 'string' ? req.body.texte.trim() : '';
  if (texte.length < 2) throw new ErreurApi(400, 'Le commentaire : 2 caractères au moins');
  if (texte.length > 1000) throw new ErreurApi(400, 'Le commentaire : 1000 caractères au plus');
  const nom = req.utilisateur ? null : nomVisiteur(req.body?.nom);
  if (!req.utilisateur) refuserLiens(texte);
  const a = auteur(req, res);
  await requete(
    'INSERT INTO commentaire_annonce (annonce_id, auteur_id, visiteur, nom, texte) VALUES ($1, $2, $3, $4, $5)',
    [req.params.id, a.utilisateurId, a.visiteur, nom, texte]
  );
  res.status(201).json(await interactions(req.params.id, req));
});

// L'auteur (compte ou visiteur) efface son commentaire ; l'administration efface n'importe lequel (modération)
routesInteractions.delete('/annonces/:id/commentaires/:commentaireId', async (req, res) => {
  const { commentaireId } = req.params;
  if (!UUID.test(commentaireId)) throw new ErreurApi(404, 'Commentaire introuvable');
  const q = qui(req);
  const { rowCount } = await requete(
    `DELETE FROM commentaire_annonce WHERE id = $1 AND annonce_id = $2
       AND ((auteur_id = $3) OR (visiteur = $4) OR $5)`,
    [commentaireId, req.params.id, q.utilisateurId, q.visiteur, req.utilisateur?.role === 'ADMIN']
  );
  if (rowCount === 0) throw new ErreurApi(404, 'Commentaire introuvable');
  res.status(204).end();
});
