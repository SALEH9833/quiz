import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { config } from '../config.js';

// Une limite qui ne compte que les ÉCHECS (le code de réponse choisi), par adresse IP seule.
// Une classe entière derrière le même Wi-Fi qui tape le bon code n'est jamais freinée ;
// quelqu'un qui essaie des codes ou des mots de passe au hasard, lui, est bloqué vite.
export function limiteEchecs({ minutes, limite, echec, message, skip = () => config.sansLimites }) {
  return rateLimit({
    windowMs: minutes * 60 * 1000,
    limit: limite,
    keyGenerator: (req) => ipKeyGenerator(req.ip),
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => !echec(res.statusCode),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip,
    message: { erreur: message },
  });
}

// Pentest : les codes de session à 6 chiffres se devinaient (1000 essais en 6 s, aucun blocage).
// 30 mauvais codes par 10 minutes et par adresse IP : une faute de frappe passe, un balayage non.
export const options = {
  codesSession: { minutes: 10, limite: 30, echec: (statut) => statut === 404, message: 'Trop de codes inconnus essayés, réessayez dans 10 minutes' },
  // Pentest : un même mot de passe essayé sur beaucoup d'e-mails (password spraying) n'était pas freiné.
  connexionsParIp: { minutes: 15, limite: 50, echec: (statut) => statut === 401, message: 'Trop de connexions échouées depuis cette adresse, réessayez dans 15 minutes' },
};

export const limiteCodesSession = limiteEchecs(options.codesSession);
export const limiteConnexionsParIp = limiteEchecs(options.connexionsParIp);
