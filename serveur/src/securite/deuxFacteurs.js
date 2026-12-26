// Double authentification (TOTP, RFC 6238) : en plus du mot de passe, un code à 6 chiffres qui change toutes les
// 30 secondes, donné par une application (Google Authenticator, Microsoft Authenticator, 2FAS, Aegis…).
// Aucune dépendance : HMAC-SHA1 de Node, comme l'exigent ces applications.
import crypto from 'node:crypto';
import { config } from '../config.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const PERIODE = 30;
const CHIFFRES = 6;

export function base32(octets) {
  let bits = 0;
  let valeur = 0;
  let sortie = '';
  for (const o of octets) {
    valeur = (valeur << 8) | o;
    bits += 8;
    while (bits >= 5) { sortie += ALPHABET[(valeur >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) sortie += ALPHABET[(valeur << (5 - bits)) & 31];
  return sortie;
}

export function deBase32(texte) {
  const propre = String(texte).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let valeur = 0;
  const octets = [];
  for (const c of propre) {
    const i = ALPHABET.indexOf(c);
    if (i < 0) throw new Error('Clé invalide');
    valeur = (valeur << 5) | i;
    bits += 5;
    if (bits >= 8) { octets.push((valeur >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(octets);
}

// Le code d'un « pas » de 30 secondes
export function codeDuPas(cle, pas) {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(pas));
  const h = crypto.createHmac('sha1', cle).update(compteur).digest();
  const decalage = h[h.length - 1] & 15;
  const nombre = (h.readUInt32BE(decalage) & 0x7fffffff) % 10 ** CHIFFRES;
  return String(nombre).padStart(CHIFFRES, '0');
}

export const pasActuel = (maintenant = Date.now()) => Math.floor(maintenant / 1000 / PERIODE);

// Vérifie un code : accepté pour le pas actuel, celui d'avant et celui d'après (horloge du téléphone un peu
// décalée). Renvoie le pas trouvé (pour refuser qu'un même code serve deux fois), ou null.
export function verifierCode(cle, code, dernierPas = null, maintenant = Date.now()) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code.replace(/\s/g, ''))) return null;
  const propre = code.replace(/\s/g, '');
  const pas = pasActuel(maintenant);
  for (const p of [pas - 1, pas, pas + 1]) {
    if (dernierPas !== null && p <= Number(dernierPas)) continue;
    const attendu = codeDuPas(cle, p);
    if (crypto.timingSafeEqual(Buffer.from(attendu), Buffer.from(propre))) return p;
  }
  return null;
}

export function nouvelleCle() {
  return crypto.randomBytes(20);              // 160 bits, comme le recommande la RFC
}

// L'adresse otpauth:// que l'application lit dans le QR code
export function adresseOtp(cle, email) {
  const emetteur = 'Quiz';
  return `otpauth://totp/${encodeURIComponent(`${emetteur}:${email}`)}?secret=${base32(cle)}&issuer=${encodeURIComponent(emetteur)}&algorithm=SHA1&digits=${CHIFFRES}&period=${PERIODE}`;
}

// La clé est gardée chiffrée en base (AES-256-GCM, clé tirée de JWT_SECRET) : une copie de la base seule
// ne permet pas de générer les codes.
const CLE_CHIFFREMENT = crypto.createHash('sha256').update(`deux-facteurs:${config.jwtSecret}`).digest();

export function chiffrer(cle) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', CLE_CHIFFREMENT, iv);
  const chiffre = Buffer.concat([c.update(cle), c.final()]);
  return [iv, c.getAuthTag(), chiffre].map((b) => b.toString('base64')).join('.');
}

export function dechiffrer(texte) {
  const [iv, etiquette, chiffre] = String(texte).split('.').map((p) => Buffer.from(p, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', CLE_CHIFFREMENT, iv);
  d.setAuthTag(etiquette);
  return Buffer.concat([d.update(chiffre), d.final()]);
}

// Les codes de secours : 8 codes à usage unique, montrés une seule fois ; seule leur empreinte est gardée
export function nouveauxCodesSecours() {
  return Array.from({ length: 8 }, () => {
    const t = base32(crypto.randomBytes(7)).slice(0, 10).toLowerCase();
    return `${t.slice(0, 5)}-${t.slice(5)}`;
  });
}
export const empreinteSecours = (code) => crypto.createHash('sha256')
  .update(`secours:${String(code).toLowerCase().replace(/[\s-]/g, '')}`).digest('hex');
