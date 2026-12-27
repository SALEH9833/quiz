// Les annonces du site : l'administration les écrit, tout le monde voit celles qui sont actives.
import { Router } from 'express';
import { requete } from '../../db.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerRole } from '../../middlewares/droits.js';
import { URL_IMAGE } from '../images/images.js';

export const ANNONCES_MAX = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Un lien sûr : https://… ou une page du site (/a-propos). Jamais javascript:, data:, http:// ni //autre-site
const LIEN = /^(https:\/\/[^\s<>"']{3,490}|\/(?!\/)[^\s<>"']{0,200})$/;
const COLONNES = 'id, titre, texte, lien, bouton, image, active, reactions, cree_le';

function texteOuNull(v, max, nom) {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') throw new ErreurApi(400, '{nom} : un texte est attendu', undefined, { nom });
  const t = v.trim();
  if (t.length > max) throw new ErreurApi(400, '{nom} : {max} caractères au plus', undefined, { nom, max });
  return t || null;
}

// Vérifie les champs envoyés ; partiel = modification (seulement les champs présents)
function valider(corps, partiel = false) {
  const a = {};
  const present = (k) => Object.hasOwn(corps, k);
  if (!partiel || present('titre')) {
    const titre = texteOuNull(corps.titre, 80, 'Titre');
    if (!titre || titre.length < 3) throw new ErreurApi(400, 'Titre : 3 caractères au moins');
    a.titre = titre;
  }
  if (!partiel || present('texte')) a.texte = texteOuNull(corps.texte, 280, 'Texte') ?? '';
  if (!partiel || present('lien')) {
    a.lien = texteOuNull(corps.lien, 500, 'Lien');
    if (a.lien && !LIEN.test(a.lien)) throw new ErreurApi(400, 'Lien : une adresse https://… ou une page du site (/a-propos)');
  }
  if (!partiel || present('bouton')) a.bouton = texteOuNull(corps.bouton, 30, 'Bouton');
  if (!partiel || present('image')) {
    a.image = texteOuNull(corps.image, 80, 'Image');
    if (a.image && !URL_IMAGE.test(a.image)) throw new ErreurApi(400, 'Image : envoyez une image depuis votre appareil');
  }
  // reactions : vrai = j'aime et commentaires permis ; faux = seulement une information
  if (!partiel || present('reactions')) {
    if (corps.reactions !== undefined && typeof corps.reactions !== 'boolean') throw new ErreurApi(400, 'Réactions : vrai ou faux');
    a.reactions = corps.reactions ?? true;
  }
  if (!partiel || present('active')) {
    if (corps.active !== undefined && typeof corps.active !== 'boolean') throw new ErreurApi(400, 'Active : vrai ou faux');
    a.active = corps.active ?? true;
  }
  return a;
}

export const routesAnnonces = Router();

// Public : les annonces actives, les plus récentes d'abord
routesAnnonces.get('/annonces', async (req, res) => {
  const { rows } = await requete(
    'SELECT id, titre, texte, lien, bouton, image, reactions FROM annonce WHERE active ORDER BY cree_le DESC LIMIT 10'
  );
  res.set('Cache-Control', 'public, max-age=60');
  res.json(rows);
});

const admin = Router();
admin.use(exigerRole('ADMIN'));

admin.get('/annonces', async (req, res) => {
  const { rows } = await requete(`SELECT ${COLONNES} FROM annonce ORDER BY cree_le DESC`);
  res.json(rows);
});

admin.post('/annonces', async (req, res) => {
  const a = valider(req.body ?? {});
  const { rows: [n] } = await requete('SELECT count(*)::int AS nombre FROM annonce');
  if (n.nombre >= ANNONCES_MAX) throw new ErreurApi(409, '{ANNONCES_MAX} annonces au plus : supprimez-en une', undefined, { ANNONCES_MAX });
  const { rows: [annonce] } = await requete(
    `INSERT INTO annonce (titre, texte, lien, bouton, image, active, reactions) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLONNES}`,
    [a.titre, a.texte, a.lien, a.bouton, a.image, a.active, a.reactions]
  );
  res.status(201).json(annonce);
});

admin.patch('/annonces/:id', async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Annonce introuvable');
  const a = valider(req.body ?? {}, true);
  const champs = Object.keys(a);
  if (champs.length === 0) throw new ErreurApi(400, 'Rien à modifier');
  const { rows: [annonce] } = await requete(
    `UPDATE annonce SET ${champs.map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING ${COLONNES}`,
    [req.params.id, ...champs.map((c) => a[c])]
  );
  if (!annonce) throw new ErreurApi(404, 'Annonce introuvable');
  res.json(annonce);
});

admin.delete('/annonces/:id', async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Annonce introuvable');
  const { rowCount } = await requete('DELETE FROM annonce WHERE id = $1', [req.params.id]);
  if (rowCount === 0) throw new ErreurApi(404, 'Annonce introuvable');
  res.status(204).end();
});

routesAnnonces.use('/admin', admin);
