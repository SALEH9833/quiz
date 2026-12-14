// Réponse courte : l'élève tape un mot, comparé aux réponses acceptées par le professeur.
// On ne tient compte ni des majuscules, ni des accents, ni des espaces en trop,
// ni de la ponctuation ou des guillemets autour (« Context. » = "context").
export const LONGUEUR_MAX = 100;

export function normaliser(texte) {
  return String(texte ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'`«»“”‘’\s]+|["'`«»“”‘’.,;:!?\s]+$/g, '');
}

// La réponse acceptée qui correspond au texte tapé, ou null
export function trouver(reponses, texte) {
  const tape = normaliser(texte);
  if (!tape) return null;
  return reponses.find((r) => normaliser(r.texte) === tape) ?? null;
}
