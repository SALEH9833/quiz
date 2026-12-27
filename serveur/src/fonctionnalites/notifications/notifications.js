// Les notifications (Web Push, BF-C35) : un compte abonne ses appareils, choisit les types qu'il veut,
// et reçoit une notification (même site fermé) pour un message, un avis ou un devoir de sa classe, un examen,
// un nouveau quiz ou cours d'un professeur suivi, ou la réponse à sa demande de compte professeur.
// Sécurité : l'adresse d'abonnement doit être celle d'un vrai service de notification (Google, Mozilla,
// Apple, Microsoft), en https : le serveur n'envoie jamais de requête vers une adresse choisie par un visiteur.
import { Router } from 'express';
import * as webpush from 'web-push';
import { requete } from '../../db.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerConnexion } from '../../middlewares/authentification.js';
import { t } from '../../langue.js';

export const TYPES_NOTIFICATION = ['MESSAGE', 'CLASSE', 'EXAMEN', 'ABONNEMENT', 'COMPTE'];
const ABONNEMENTS_MAX = 10;                 // appareils par compte
const SERVICES = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];
const BASE64URL = /^[A-Za-z0-9_-]+$/;

// Les tests lisent les notifications « envoyées » ici
export const boiteNotifications = [];
if (config.vapid) webpush.setVapidDetails(config.vapid.sujet, config.vapid.publique, config.vapid.privee);
const actif = () => Boolean(config.vapid) || config.test;

function adresseService(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return null;
  let url;
  try { url = new URL(endpoint); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  return SERVICES.some((s) => s.test(url.hostname)) ? url.href : null;
}

// ---------- Envoi ----------

// Notifier des comptes : titre et texte en français avec des {noms}, traduits dans la langue de chacun.
// Seuls les comptes actifs qui ont choisi ce type, sur chacun de leurs appareils. N'échoue jamais.
export async function notifier(utilisateurIds, type, { titre, texte, lien = '/', valeurs } = {}) {
  if (!actif() || !utilisateurIds?.length) return 0;
  try {
    const { rows } = await requete(
      `SELECT a.id, a.endpoint, a.p256dh, a.auth, u.langue FROM abonnement_push a JOIN utilisateur u ON u.id = a.utilisateur_id
       WHERE a.utilisateur_id = ANY($1::uuid[]) AND u.actif AND $2 = ANY(u.notifications)`,
      [[...new Set(utilisateurIds)], type]
    );
    await Promise.all(rows.map(async (a) => {
      const message = { titre: t(a.langue, titre, valeurs), texte: t(a.langue, texte, valeurs), lien, type };
      if (config.test || !config.vapid) { boiteNotifications.push({ ...message, endpoint: a.endpoint }); return; }
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
          JSON.stringify(message), { TTL: 24 * 3600, timeout: 10_000 });
      } catch (err) {
        // L'appareil s'est désabonné (ou le navigateur a été réinstallé) : on oublie l'abonnement
        if (err.statusCode === 404 || err.statusCode === 410) await requete('DELETE FROM abonnement_push WHERE id = $1', [a.id]);
        else console.error(`Notification non envoyée (${err.statusCode ?? err.message})`);
      }
    }));
    return rows.length;
  } catch (err) {
    console.error(`Notifications : ${err.message}`);
    return 0;
  }
}

// ---------- Routes ----------

export const routesNotifications = Router();

// La clé publique, pour que le navigateur s'abonne (active : false si les clés ne sont pas réglées)
routesNotifications.get('/notifications/cle', (req, res) => {
  res.json({ active: actif(), cle: config.vapid?.publique ?? null });
});

routesNotifications.use('/notifications', exigerConnexion);

routesNotifications.get('/notifications/reglages', async (req, res) => {
  const { rows: [r] } = await requete(
    `SELECT u.notifications, (SELECT count(*)::int FROM abonnement_push a WHERE a.utilisateur_id = u.id) AS appareils
     FROM utilisateur u WHERE u.id = $1`, [req.utilisateur.id]);
  res.json({ active: actif(), types: r.notifications, appareils: r.appareils, tous: TYPES_NOTIFICATION });
});

routesNotifications.put('/notifications/reglages', async (req, res) => {
  const { types } = req.body ?? {};
  if (!Array.isArray(types) || types.length > TYPES_NOTIFICATION.length || types.some((x) => !TYPES_NOTIFICATION.includes(x))) {
    throw new ErreurApi(400, 'Types de notification : une liste parmi MESSAGE, CLASSE, EXAMEN, ABONNEMENT, COMPTE');
  }
  await requete('UPDATE utilisateur SET notifications = $2 WHERE id = $1', [req.utilisateur.id, [...new Set(types)]]);
  res.json({ types: [...new Set(types)] });
});

// Abonner cet appareil : { endpoint, keys: { p256dh, auth } }, tel que le navigateur le donne
routesNotifications.post('/notifications/abonnement', async (req, res) => {
  if (!actif()) throw new ErreurApi(503, 'Les notifications ne sont pas encore activées sur ce site');
  const { endpoint, keys } = req.body ?? {};
  const adresse = adresseService(endpoint);
  if (!adresse) throw new ErreurApi(400, 'Abonnement : adresse de service de notification invalide');
  const p256dh = keys?.p256dh; const auth = keys?.auth;
  if (typeof p256dh !== 'string' || !BASE64URL.test(p256dh) || p256dh.length < 80 || p256dh.length > 120
    || typeof auth !== 'string' || !BASE64URL.test(auth) || auth.length < 16 || auth.length > 40) {
    throw new ErreurApi(400, 'Abonnement : clés invalides');
  }
  const { rows: [n] } = await requete('SELECT count(*)::int AS n FROM abonnement_push WHERE utilisateur_id = $1', [req.utilisateur.id]);
  if (n.n >= ABONNEMENTS_MAX) {
    // Le plus ancien appareil laisse sa place
    await requete(`DELETE FROM abonnement_push WHERE id = (SELECT id FROM abonnement_push WHERE utilisateur_id = $1 ORDER BY cree_le LIMIT 1)`, [req.utilisateur.id]);
  }
  await requete(
    `INSERT INTO abonnement_push (utilisateur_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)
     ON CONFLICT (endpoint) DO UPDATE SET utilisateur_id = $1, p256dh = $3, auth = $4`,
    [req.utilisateur.id, adresse, p256dh, auth]);
  res.status(201).json({ abonne: true });
});

// Désabonner cet appareil
routesNotifications.post('/notifications/desabonnement', async (req, res) => {
  const adresse = adresseService(req.body?.endpoint);
  if (!adresse) throw new ErreurApi(400, 'Abonnement : adresse de service de notification invalide');
  await requete('DELETE FROM abonnement_push WHERE endpoint = $1 AND utilisateur_id = $2', [adresse, req.utilisateur.id]);
  res.status(204).end();
});
