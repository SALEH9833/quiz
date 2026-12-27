import 'dotenv/config';

const VALEURS_MODELES = ['CHANGER_MOI', 'a-remplacer'];

function obligatoire(nom) {
  const valeur = process.env[nom];
  if (!valeur || VALEURS_MODELES.some((modele) => valeur.includes(modele))) {
    throw new Error(`Configuration : ${nom} est absente ou non remplie dans serveur/.env`);
  }
  return valeur;
}

// « Quiz <noreply@exemple.com> » → { name: 'Quiz', email: 'noreply@exemple.com' }
function expediteur(texte) {
  if (!texte) return null;
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(texte);
  return m ? { name: m[1] || 'YümmaDev Quiz', email: m[2] } : { name: 'YümmaDev Quiz', email: texte.trim() };
}

const jwtSecret = obligatoire('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('Configuration : JWT_SECRET doit faire au moins 32 caractères');
}

export const config = Object.freeze({
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: obligatoire('DATABASE_URL'),
  jwtSecret,
  // Déconnexion automatique après ce temps sans activité (30 min par défaut), et au plus tard après 12 h
  inactiviteMinutes: Number(process.env.INACTIVITE_MINUTES) > 0 ? Number(process.env.INACTIVITE_MINUTES) : 30,
  sessionMaxHeures: 12,
  production: process.env.NODE_ENV === 'production',
  // L'adresse du site (pour les liens envoyés par e-mail) : jamais déduite de la requête, qu'un attaquant peut falsifier
  urlSite: (process.env.URL_SITE ?? 'http://localhost:5173').replace(/\/+$/, ''),
  test: process.env.NODE_ENV === 'test',
  // Les e-mails (Brevo) : facultatif. COURRIEL_EXPEDITEUR = « Nom <adresse@domaine> » (adresse validée chez Brevo)
  brevoCle: process.env.BREVO_CLE_API || null,
  // Annonces (facultatif) : l'identifiant éditeur « ca-pub-… ». Sans lui, aucune annonce et pas d'ads.txt
  annonces: /^ca-pub-\d{10,20}$/.test(process.env.ADSENSE_CLIENT ?? '') ? process.env.ADSENSE_CLIENT : null,
  courrielExpediteur: expediteur(process.env.COURRIEL_EXPEDITEUR),
  // Notifications (Web Push) : facultatif. Les deux clés VAPID se créent avec npm run cles-notifications -w serveur
  vapid: process.env.VAPID_PUBLIQUE && process.env.VAPID_PRIVEE
    ? { publique: process.env.VAPID_PUBLIQUE, privee: process.env.VAPID_PRIVEE, sujet: process.env.VAPID_SUJET || 'mailto:contact@yummadev.com' }
    : null,
  // En production, l'administration exige la double authentification (ADMIN_2FA=facultatif pour la désactiver)
  admin2faObligatoire: process.env.NODE_ENV === 'production' ? process.env.ADMIN_2FA !== 'facultatif' : process.env.ADMIN_2FA === 'obligatoire',
  // Limites de débit coupées pour les tests et le remplissage de démo, JAMAIS en production
  sansLimites: process.env.NODE_ENV !== 'production'
    && (process.env.NODE_ENV === 'test' || process.env.QUIZ_SANS_LIMITES === '1'),
});