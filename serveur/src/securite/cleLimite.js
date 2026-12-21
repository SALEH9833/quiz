// À qui compter une requête pour la limite générale de l'API.
// Toute une classe passe souvent par la MÊME adresse IP (le Wi-Fi de l'école) : compter par adresse
// bloquerait 130 élèves qui suivent une session chaque seconde. On compte donc par personne quand on sait
// qui elle est (jeton signé, impossible à inventer) : compte connecté, élève d'une session, partie d'un invité.
// Sans jeton valable, on compte par adresse IP, comme avant.
import jwt from 'jsonwebtoken';
import { ipKeyGenerator } from 'express-rate-limit';
import { config } from '../config.js';

const JETONS = [
  ['session', 'quiz-session', 'u'],
  ['participant', 'participant', 'p'],
  ['partie', 'partie', 'g'],
];

export function clePersonne(req) {
  for (const [cookie, audience, prefixe] of JETONS) {
    const jeton = req.cookies?.[cookie];
    if (!jeton) continue;
    try {
      const contenu = jwt.verify(jeton, config.jwtSecret, { algorithms: ['HS256'], audience });
      const id = contenu.sub ?? contenu.pid ?? contenu.id;
      if (id) return `${prefixe}:${id}`;
    } catch {
      // jeton expiré ou faux : on passe au suivant, puis à l'adresse IP
    }
  }
  return `ip:${ipKeyGenerator(req.ip)}`;
}
