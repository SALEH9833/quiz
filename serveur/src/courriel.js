import { config } from './config.js';

// Envoi d'e-mails. Sans service d'envoi configuré (développement), le message s'affiche dans la console
// du serveur : le lien « mot de passe oublié » se copie de là. Les tests lisent la boîte de test.
// En production, brancher ici un service d'envoi (SMTP, Brevo, Resend…).
export const boiteDeTest = [];

export async function envoyerCourriel({ a, sujet, texte }) {
  if (config.test) { boiteDeTest.push({ a, sujet, texte }); return; }
  console.info(`\n✉  E-mail pour ${a} — ${sujet}\n${texte}\n`);
}
