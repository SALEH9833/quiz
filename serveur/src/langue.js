// La langue des réponses du serveur : fr (par défaut), en ou ar.
// Le site l'envoie dans l'en-tête X-Langue ; un compte garde la sienne (colonne langue) pour ses e-mails.
// Le texte reste écrit en français dans le code : t(langue, 'Quiz introuvable') cherche sa traduction
// dans src/langues/en.js ou ar.js, et garde le français s'il n'y en a pas.
import en from './langues/en.js';
import ar from './langues/ar.js';

export const LANGUES = ['fr', 'en', 'ar'];
const DICTIONNAIRES = { en, ar };

export const langueValide = (l) => (LANGUES.includes(l) ? l : 'fr');

export function t(langue, texte, valeurs) {
  const traduction = DICTIONNAIRES[langue]?.[texte];
  const brut = typeof traduction === 'string' ? traduction : texte;
  return valeurs ? brut.replace(/\{(\w+)\}/g, (tout, nom) => (valeurs[nom] ?? tout)) : brut;
}

// Middleware : req.langue d'après l'en-tête X-Langue du site
export function lireLangue(req, res, next) {
  req.langue = langueValide(req.get('x-langue'));
  next();
}
