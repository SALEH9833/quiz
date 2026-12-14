// Type « Texte à trous » : le professeur écrit « Le port [443] sert à [HTTPS|https] ».
// On garde l'énoncé avec ___ à la place de chaque mot, et un trou = une liste de variantes acceptées.
import { normaliser } from './reponseCourte.js';

export const TROU = '___';
export const TROUS_MAX = 6;
const CROCHETS = /\[([^[\]]{1,300})\]/g;

// Renvoie { enonce, trous: [['HTTPS', 'https'], …] } ou { erreur }
export function decouper(texte) {
  const brut = String(texte ?? '');
  if (brut.replace(CROCHETS, '').includes(TROU)) return { erreur: 'Texte à trous : n’écrivez pas ___ vous-même, mettez les mots entre crochets' };
  const trous = [];
  const enonce = brut.replace(CROCHETS, (_, mots) => {
    trous.push(mots.split('|').map((m) => m.trim()).filter(Boolean));
    return TROU;
  });
  if (trous.length === 0) return { erreur: 'Texte à trous : mettez au moins un mot entre crochets, ex. « le port [443] »' };
  if (trous.length > TROUS_MAX) return { erreur: `Texte à trous : ${TROUS_MAX} trous au plus` };
  if (/[[\]]/.test(enonce)) return { erreur: 'Texte à trous : un crochet n’est pas fermé' };
  for (const [i, variantes] of trous.entries()) {
    if (variantes.length === 0) return { erreur: `Texte à trous : le trou ${i + 1} est vide` };
    if (variantes.some((v) => v.length > 100)) return { erreur: `Texte à trous : le trou ${i + 1} dépasse 100 caractères` };
    if (variantes.join('|').length > 300) return { erreur: `Texte à trous : le trou ${i + 1} a trop de variantes` };
  }
  return { enonce, trous };
}

// Le mot tapé dans un trou est-il l'une des variantes ? (majuscules, accents, ponctuation autour : sans importance)
export function trouJuste(variantes, tape) {
  const t = normaliser(tape);
  return Boolean(t) && String(variantes).split('|').some((v) => normaliser(v) === t);
}
