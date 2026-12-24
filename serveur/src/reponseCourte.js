// Réponse courte : l'élève tape un mot, comparé aux réponses acceptées par le professeur.
// On ne tient compte ni des majuscules, ni des accents, ni des espaces en trop,
// ni de la ponctuation ou des guillemets autour (« Context. » = "context"), ni des voyelles courtes arabes ;
// pour un nombre, la virgule décimale vaut le point (0,667 = 0.667).
export const LONGUEUR_MAX = 100;

// Les chiffres arabes (٠١٢…) et persans (۰۱۲…) deviennent 0, 1, 2…
export function chiffresLatins(texte) {
  return String(texte ?? '')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
}

// Arabe : les voyelles courtes (harakat), le tatweel et la hamza sur alef/waw/ya ne comptent pas
// (après NFD, أ إ آ ؤ ئ se décomposent en lettre + signe, retiré ici) ; ى = ي, ة = ه, ٱ = ا
export function normaliser(texte) {
  return chiffresLatins(texte)
    .normalize('NFD').replace(/[̀-ًͯ-ٰٟـ]/g, '')
    .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ٱ/g, 'ا')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/(\d)[,٫](?=\d)/g, '$1.')            // 0,667 = 0.667 : virgule ou point décimal, c'est pareil
    .trim()
    .replace(/^["'`«»“”‘’\s]+|["'`«»“”‘’.,;:!?؟،؛\s]+$/g, '');
}

// La réponse acceptée qui correspond au texte tapé, ou null
export function trouver(reponses, texte) {
  const tape = normaliser(texte);
  if (!tape) return null;
  return reponses.find((r) => normaliser(r.texte) === tape) ?? null;
}
