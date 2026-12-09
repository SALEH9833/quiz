import { ErreurApi } from './erreurs.js';

// Exemple : exigerRole('ADMIN') ou exigerRole('CREATEUR', 'ADMIN')
export function exigerRole(...roles) {
  return (req, res, next) => {
    if (!req.utilisateur) throw new ErreurApi(401, 'Connexion requise');
    if (!roles.includes(req.utilisateur.role)) throw new ErreurApi(403, 'Accès interdit pour ce rôle');
    next();
  };
}   