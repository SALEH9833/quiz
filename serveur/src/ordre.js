// Type « Remettre dans l'ordre » : mélanger les éléments sans jamais donner le bon ordre.
import { createHash } from 'node:crypto';

const empreinte = (graine, id) => createHash('sha256').update(`${graine}:${id}`).digest('hex');

// elements : dans le BON ordre. Le mélange dépend de la graine (la partie, ou la session) :
// il reste le même si l'élève recharge la page, et il est différent d'un élève à l'autre.
// S'il tombe sur le bon ordre, on décale d'un cran : l'élève a toujours quelque chose à faire.
export function melanger(elements, graine) {
  const melange = [...elements].sort((a, b) => (empreinte(graine, a.id) < empreinte(graine, b.id) ? -1 : 1));
  const identique = melange.every((e, i) => e.id === elements[i].id);
  return identique && melange.length > 1 ? [...melange.slice(1), melange[0]] : melange;
}
