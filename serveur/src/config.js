import 'dotenv/config';

const VALEURS_MODELES = ['CHANGER_MOI', 'a-remplacer'];

function obligatoire(nom) {
  const valeur = process.env[nom];
  if (!valeur || VALEURS_MODELES.some((modele) => valeur.includes(modele))) {
    throw new Error(`Configuration : ${nom} est absente ou non remplie dans serveur/.env`);
  }
  return valeur;
}

const jwtSecret = obligatoire('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('Configuration : JWT_SECRET doit faire au moins 32 caractères');
}

export const config = Object.freeze({
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: obligatoire('DATABASE_URL'),
  jwtSecret,
  production: process.env.NODE_ENV === 'production',
  // L'adresse du site (pour les liens envoyés par e-mail) : jamais déduite de la requête, qu'un attaquant peut falsifier
  urlSite: (process.env.URL_SITE ?? 'http://localhost:5173').replace(/\/+$/, ''),
  test: process.env.NODE_ENV === 'test',
  // Limites de débit coupées pour les tests et le remplissage de démo, JAMAIS en production
  sansLimites: process.env.NODE_ENV !== 'production'
    && (process.env.NODE_ENV === 'test' || process.env.QUIZ_SANS_LIMITES === '1'),
});