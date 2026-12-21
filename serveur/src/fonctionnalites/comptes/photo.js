// La photo de profil : envoyée depuis l'appareil (le navigateur la recadre et la réduit avant), gardée
// dans la table image, et montrée partout où apparaît le pseudo. Pas d'adresse d'un autre site : une
// image venue d'ailleurs peut changer après coup ou servir à pister les visiteurs.
import express, { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requete, transaction } from '../../db.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerConnexion } from '../../middlewares/authentification.js';
import { TAILLE_MAX, URL_IMAGE, formatReel } from '../images/images.js';

const limitePhotos = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 10, keyGenerator: (req) => req.utilisateur.id,
  standardHeaders: 'draft-7', legacyHeaders: false, skip: () => config.sansLimites,
  message: { erreur: 'Trop de changements de photo, réessayez dans une heure' },
});

// L'ancienne photo envoyée ici par cette personne : effacée (une image par personne pour sa photo)
async function effacerAncienne(client, utilisateurId) {
  const { rows: [u] } = await client.query('SELECT avatar FROM utilisateur WHERE id = $1', [utilisateurId]);
  if (u?.avatar && URL_IMAGE.test(u.avatar)) {
    await client.query('DELETE FROM image WHERE id = $1 AND createur_id = $2', [u.avatar.split('/').pop(), utilisateurId]);
  }
}

export const routesPhoto = Router();

routesPhoto.post('/comptes/moi/photo', exigerConnexion, limitePhotos,
  express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: TAILLE_MAX }),
  async (req, res) => {
    const octets = req.body;
    if (!Buffer.isBuffer(octets) || octets.length === 0) throw new ErreurApi(400, 'Envoyez une image PNG, JPEG ou WebP');
    const type = formatReel(octets);
    if (!type || type !== req.get('content-type')) throw new ErreurApi(400, 'Ce fichier n’est pas une image PNG, JPEG ou WebP');
    const avatar = await transaction(async (client) => {
      await effacerAncienne(client, req.utilisateur.id);
      const { rows: [image] } = await client.query(
        'INSERT INTO image (createur_id, type, donnees) VALUES ($1, $2, $3) RETURNING id', [req.utilisateur.id, type, octets]
      );
      const url = `/api/v1/images/${image.id}`;
      await client.query('UPDATE utilisateur SET avatar = $2 WHERE id = $1', [req.utilisateur.id, url]);
      return url;
    });
    res.status(201).json({ avatar });
  });

routesPhoto.delete('/comptes/moi/photo', exigerConnexion, async (req, res) => {
  await transaction(async (client) => {
    await effacerAncienne(client, req.utilisateur.id);
    await client.query('UPDATE utilisateur SET avatar = NULL WHERE id = $1', [req.utilisateur.id]);
  });
  res.status(204).end();
});
