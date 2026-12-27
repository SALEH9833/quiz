// Les images des questions : envoyées par le professeur, servies à tous (une question publiée est publique).
import express, { Router } from 'express';
import { requete } from '../../db.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerRole } from '../../middlewares/droits.js';

export const TAILLE_MAX = 1024 * 1024;          // 1 Mo : le navigateur réduit l'image avant l'envoi
export const IMAGES_MAX = 500;                   // par professeur
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// L'adresse d'une image envoyée ici (gardée dans la question)
export const URL_IMAGE = /^\/api\/v1\/images\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Le vrai format, lu dans les premiers octets : on ne croit pas l'en-tête Content-Type sur parole
export function formatReel(octets) {
  // Seulement des octets : jamais un texte ni un tableau (un corps de requête peut être n'importe quoi)
  if (!Buffer.isBuffer(octets) || Array.isArray(octets) || typeof octets === 'string') return null;
  if (octets.length >= 8 && octets.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (octets.length >= 3 && octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff) return 'image/jpeg';
  if (octets.length >= 12 && octets.toString('latin1', 0, 4) === 'RIFF' && octets.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export const routesImages = Router();

routesImages.post('/createur/images', exigerRole('CREATEUR', 'ADMIN'),
  express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: TAILLE_MAX }),
  async (req, res) => {
    const octets = req.body;
    if (!Buffer.isBuffer(octets) || octets.length === 0) throw new ErreurApi(400, 'Envoyez une image PNG, JPEG ou WebP');
    const type = formatReel(octets);
    if (!type || type !== req.get('content-type')) throw new ErreurApi(400, 'Ce fichier n’est pas une image PNG, JPEG ou WebP');
    const { rows: [n] } = await requete('SELECT count(*)::int AS nombre FROM image WHERE createur_id = $1', [req.utilisateur.id]);
    if (n.nombre >= IMAGES_MAX) throw new ErreurApi(409, '{IMAGES_MAX} images au plus par professeur', undefined, { IMAGES_MAX });
    const { rows: [image] } = await requete(
      'INSERT INTO image (createur_id, type, donnees) VALUES ($1, $2, $3) RETURNING id', [req.utilisateur.id, type, octets]
    );
    res.status(201).json({ url: `/api/v1/images/${image.id}` });
  });

routesImages.get('/images/:id', async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Image introuvable');
  const { rows: [image] } = await requete('SELECT type, donnees FROM image WHERE id = $1', [req.params.id]);
  if (!image) throw new ErreurApi(404, 'Image introuvable');
  res.set({
    'Content-Type': image.type,
    'Cache-Control': 'public, max-age=31536000, immutable',     // une image ne change jamais : nouvelle image = nouvelle adresse
    'Content-Security-Policy': "default-src 'none'",
    'Content-Disposition': 'inline',
  });
  res.send(image.donnees);
});
