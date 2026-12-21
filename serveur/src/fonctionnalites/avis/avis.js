// Les avis sur le site : une note de 1 à 5 étoiles et un texte, avec ou sans compte.
// Un avis est publié tout de suite ; l'administration le relit ensuite et le retire s'il ne va pas.
import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { requete } from '../../db.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerRole } from '../../middlewares/droits.js';
import { auteur, nomVisiteur, refuserLiens } from '../visiteur.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const AVIS_AFFICHES = 12;

// 3 avis par heure : par compte, ou par adresse IP sans compte
const limiteAvis = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  keyGenerator: (req) => (req.utilisateur ? `u:${req.utilisateur.id}` : `ip:${ipKeyGenerator(req.ip)}`),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Vous avez déjà envoyé plusieurs avis, merci ! Réessayez plus tard.' },
});

const AUTEUR = `coalesce(u.pseudo, a.nom, 'Visiteur') AS auteur, u.avatar AS avatar_auteur, CASE WHEN u.id IS NULL THEN 'VISITEUR' ELSE u.role END AS role_auteur`;

export const routesAvis = Router();

// Public : les avis publiés (les plus récents), leur nombre et la note moyenne
routesAvis.get('/avis', async (req, res) => {
  const [{ rows: avis }, { rows: [resume] }] = await Promise.all([
    requete(
      `SELECT a.id, a.note, a.texte, a.cree_le, ${AUTEUR}
       FROM avis a LEFT JOIN utilisateur u ON u.id = a.auteur_id
       WHERE a.publie AND (u.actif OR a.auteur_id IS NULL)
       ORDER BY a.cree_le DESC LIMIT ${AVIS_AFFICHES}`
    ),
    requete(
      `SELECT count(*)::int AS nombre, round(avg(note), 1)::float AS moyenne
       FROM avis a LEFT JOIN utilisateur u ON u.id = a.auteur_id
       WHERE a.publie AND (u.actif OR a.auteur_id IS NULL)`
    ),
  ]);
  res.json({ avis, nombre: resume.nombre, moyenne: resume.moyenne });
});

// Donner son avis (avec ou sans compte). Il est publié tout de suite.
routesAvis.post('/avis', limiteAvis, async (req, res) => {
  const corps = req.body ?? {};
  const note = corps.note;
  if (!Number.isInteger(note) || note < 1 || note > 5) throw new ErreurApi(400, 'Note : de 1 à 5 étoiles');
  const texte = typeof corps.texte === 'string' ? corps.texte.trim() : '';
  if (texte.length < 5) throw new ErreurApi(400, 'Votre avis : 5 caractères au moins');
  if (texte.length > 500) throw new ErreurApi(400, 'Votre avis : 500 caractères au plus');
  const nom = req.utilisateur ? null : nomVisiteur(corps.nom);
  if (!req.utilisateur) refuserLiens(texte);
  const a = auteur(req, res);
  await requete(
    'INSERT INTO avis (note, texte, auteur_id, visiteur, nom) VALUES ($1, $2, $3, $4, $5)',
    [note, texte, a.utilisateurId, a.visiteur, nom]
  );
  res.status(201).json({ message: 'Merci pour votre avis !' });
});

// L'administration : tous les avis (les nouveaux, pas encore relus, d'abord), retirer, republier, supprimer
const admin = Router();
admin.use(exigerRole('ADMIN'));

admin.get('/avis', async (req, res) => {
  const { rows } = await requete(
    `SELECT a.id, a.note, a.texte, a.publie, a.vu, a.cree_le, ${AUTEUR}, u.email AS email_auteur
     FROM avis a LEFT JOIN utilisateur u ON u.id = a.auteur_id
     ORDER BY a.vu, a.cree_le DESC LIMIT 500`
  );
  res.json(rows);
});

admin.patch('/avis/:id', async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Avis introuvable');
  const { publie } = req.body ?? {};
  if (publie !== undefined && typeof publie !== 'boolean') throw new ErreurApi(400, 'publie : vrai ou faux');
  // Toute décision de l'administration (garder, retirer, republier) marque l'avis comme relu
  const { rows: [avis] } = await requete(
    'UPDATE avis SET publie = coalesce($2, publie), vu = true WHERE id = $1 RETURNING id, publie, vu', [req.params.id, publie ?? null]
  );
  if (!avis) throw new ErreurApi(404, 'Avis introuvable');
  res.json(avis);
});

admin.delete('/avis/:id', async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Avis introuvable');
  const { rowCount } = await requete('DELETE FROM avis WHERE id = $1', [req.params.id]);
  if (rowCount === 0) throw new ErreurApi(404, 'Avis introuvable');
  res.status(204).end();
});

routesAvis.use('/admin', admin);
