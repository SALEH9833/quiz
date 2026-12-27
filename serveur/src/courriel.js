import { config } from './config.js';
import { t } from './langue.js';

// Envoi d'e-mails.
// - En ligne : avec Brevo (offre gratuite, 300 e-mails par jour) si BREVO_CLE_API et COURRIEL_EXPEDITEUR sont réglés.
// - En développement, sans clé : le message s'affiche dans la console du serveur (le lien se copie de là).
// - Les tests lisent la boîte de test.
// Un e-mail qui ne part pas ne bloque jamais l'action (on le note dans les journaux du serveur).
export const boiteDeTest = [];
// Au plus 200 e-mails aux abonnés par quiz ou cours publié (l'offre gratuite de Brevo en envoie 300 par jour)
export const COURRIELS_MAX = 200;

const ECHAPPER = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const echapper = (t) => String(t).replace(/[&<>"']/g, (c) => ECHAPPER[c]);

// Le même message en HTML simple : paragraphes, et les liens deviennent cliquables
function enHtml(texte) {
  const corps = texte.split(/\n{2,}/).map((p) => {
    const html = echapper(p).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#3A2719">${u}</a>`)
    return `<p style="margin:0 0 14px">${html.replace(/\n/g, '<br>')}</p>`;
  }).join('');
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#3A2719;max-width:560px">${corps}
    <p style="margin:24px 0 0;color:#7A6655;font-size:12px">YümmaDev Quiz · ${echapper(config.urlSite)} · contact@yummadev.com</p></div>`;
}

// Dans les journaux, une seule ligne par message : un texte saisi par un visiteur (établissement, message…)
// ne peut pas fabriquer de fausses lignes de journal (retours à la ligne et caractères de contrôle remplacés)
// (le dernier replace ne change plus rien : c'est la forme que CodeQL reconnaît comme protection)
const pourJournal = (t) => String(t)
  .replace(/[\r\n\u2028\u2029]+/g, ' | ')
  .replace(/[\u0000-\u001f\u007f]/g, '')
  .replace(/\n/g, '');

// sujet et texte sont écrits en français avec des {noms} : traduits dans la langue du destinataire, puis remplis
export async function envoyerCourriel({ a, sujet: modeleSujet, texte: modeleTexte, valeurs, langue = 'fr' }) {
  const sujet = t(langue, modeleSujet, valeurs);
  const texte = t(langue, modeleTexte, valeurs);
  if (config.test) { boiteDeTest.push({ a, sujet, texte }); return true; }
  if (!config.brevoCle || !config.courrielExpediteur) {
    console.info(`✉  E-mail pour ${pourJournal(a)}, ${pourJournal(sujet)} : ${pourJournal(texte)}`);
    return true;
  }
  try {
    const reponse = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': config.brevoCle, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: config.courrielExpediteur,
        to: [{ email: a }],
        subject: sujet,
        textContent: texte,
        htmlContent: enHtml(texte),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!reponse.ok) {
      console.error(`E-mail non envoyé à ${pourJournal(a)} (Brevo ${reponse.status}) : ${pourJournal((await reponse.text()).slice(0, 300))}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`E-mail non envoyé à ${pourJournal(a)} : ${pourJournal(err.message)}`);
    return false;
  }
}
