// Le journal de sécurité : ce qui ressemble à une attaque, noté pour l'administration (30 jours).
import { requete } from '../db.js';
import { config } from '../config.js';

const GARDER_JOURS = 30;
const PAR_MINUTE_MAX = 30;            // par adresse et par type : un robot ne remplit pas la base

// Adresses que seuls les robots d'attaque visitent (le site n'a ni PHP, ni WordPress, ni fichier .env public)
export const SONDES = /^\/(?:\.env|\.git|\.aws|\.ssh|\.DS_Store|wp-|wordpress|xmlrpc\.php|phpmyadmin|pma|admin\.php|config\.php|server-status|cgi-bin|vendor\/phpunit|actuator|boaform|HNAP1|owa\/|autodiscover|.*\.(?:php|asp|aspx|jsp|cgi|sql|bak|zip|tar|gz)$)/i;

// « saleh@exemple.com » → « sa***@exemple.com » : assez pour reconnaître une cible, sans garder l'adresse
export function masquerEmail(email) {
  if (typeof email !== 'string' || !email.includes('@')) return null;
  const [nom, domaine] = email.trim().toLowerCase().slice(0, 254).split('@');
  return `${nom.slice(0, 2)}***@${(domaine ?? '').slice(0, 60)}`;
}

let dernierMenage = 0;
export async function noter(type, req, detail = null) {
  if (config.test && !noter.actifEnTest) return;
  try {
    const ip = String(req.ip ?? '').replace(/^::ffff:/, '').slice(0, 45) || null;
    await requete(
      `INSERT INTO journal_securite (type, ip, methode, chemin, detail)
       SELECT $1::varchar, $2::varchar, $3::varchar, $4::varchar, $5::varchar
       WHERE (SELECT count(*) FROM journal_securite
              WHERE type = $1::varchar AND ip IS NOT DISTINCT FROM $2::varchar AND survenu_le > now() - interval '1 minute') < ${PAR_MINUTE_MAX}`,
      [type, ip, String(req.method).slice(0, 10), String(req.originalUrl ?? req.url).split('?')[0].slice(0, 200), detail?.slice(0, 200) ?? null]
    );
    if (Date.now() - dernierMenage > 60 * 60 * 1000) {
      dernierMenage = Date.now();
      await requete(`DELETE FROM journal_securite WHERE survenu_le < now() - interval '${GARDER_JOURS} days'`);
    }
  } catch (err) { if (noter.actifEnTest) console.error(err.message); /* le journal ne doit jamais empêcher le site de répondre */ }
}
noter.actifEnTest = false;

// Après chaque réponse : ce qui mérite d'être noté
export function surveiller(req, res, next) {
  res.on('finish', () => {
    const chemin = req.originalUrl.split('?')[0];
    if (res.statusCode === 429) noter('LIMITE', req, 'Trop d’essais : bloqué par la limite');
    else if (res.statusCode === 401 && req.method === 'POST' && chemin === '/api/v1/comptes/connexion') {
      noter('CONNEXION_ECHOUEE', req, masquerEmail(req.body?.email));
    } else if (res.statusCode === 401 && req.method === 'POST' && chemin === '/api/v1/comptes/connexion/code') {
      noter('CONNEXION_ECHOUEE', req, 'Code de double authentification faux');
    } else if ((res.statusCode === 401 || res.statusCode === 403) && /^\/api\/v1\/(?:admin|createur)(?:\/|$)/.test(chemin)) {
      noter('ACCES_REFUSE', req, res.statusCode === 401 ? 'Sans être connecté' : 'Sans le bon rôle');
    }
  });
  next();
}

// Une sonde : on note, et on répond 404 sans rien d'autre
export function bloquerSondes(req, res, next) {
  if (!SONDES.test(req.path)) return next();
  noter('SONDE', req, req.get('user-agent')?.slice(0, 200) ?? null);
  res.status(404).type('text/plain').send('Introuvable');
}

// Pour l'administration : les derniers événements, les chiffres des dernières 24 h et les adresses les plus actives
export async function rapport({ type } = {}) {
  const filtre = ['CONNEXION_ECHOUEE', 'LIMITE', 'ACCES_REFUSE', 'SONDE'].includes(type) ? type : null;
  const [{ rows: evenements }, { rows: compteurs }, { rows: adresses }] = await Promise.all([
    requete(
      `SELECT id, type, ip, methode, chemin, detail, survenu_le FROM journal_securite
       WHERE $1::varchar IS NULL OR type = $1 ORDER BY survenu_le DESC LIMIT 200`, [filtre]),
    requete(
      `SELECT type, count(*)::int AS nombre FROM journal_securite
       WHERE survenu_le > now() - interval '24 hours' GROUP BY type`),
    requete(
      `SELECT ip, count(*)::int AS nombre, max(survenu_le) AS dernier, array_agg(DISTINCT type) AS types
       FROM journal_securite WHERE survenu_le > now() - interval '7 days' AND ip IS NOT NULL
       GROUP BY ip ORDER BY nombre DESC LIMIT 10`),
  ]);
  return {
    dernieres24h: Object.fromEntries(['CONNEXION_ECHOUEE', 'LIMITE', 'ACCES_REFUSE', 'SONDE'].map((t) => [t, compteurs.find((c) => c.type === t)?.nombre ?? 0])),
    adresses,
    evenements,
  };
}
