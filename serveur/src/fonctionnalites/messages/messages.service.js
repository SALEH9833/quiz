import { ErreurApi } from '../../middlewares/erreurs.js';
import { config } from '../../config.js';
import { envoyerCourriel } from '../../courriel.js';
import { trouverClasse } from '../classes/classes.depot.js';
import * as depot from './messages.depot.js';
import { notifier } from '../notifications/notifications.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEXTE_MAX = 2000;

function identifiant(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(404, '{nom} introuvable', undefined, { nom });
  return valeur;
}
function texte(valeur, nom, max) {
  const propre = typeof valeur === 'string' ? valeur.trim() : '';
  if (propre.length === 0) throw new ErreurApi(400, '{nom} : vide', undefined, { nom });
  if (propre.length > max) throw new ErreurApi(400, '{nom} : {max} caractères au plus', undefined, { nom, max });
  return propre;
}
// Le lien vers la messagerie, selon le rôle de celui qui reçoit
const lienMessages = (role) => `${config.urlSite}${role === 'JOUEUR' ? '/profil/messages' : '/createur/messages'}`;

// ---------- Messages ----------

export const contacts = (utilisateur) => depot.contacts(utilisateur);
export const conversations = (utilisateur) => depot.conversations(utilisateur.id);

export async function fil(utilisateur, partenaireId) {
  identifiant(partenaireId, 'Conversation');
  const p = await depot.partenaire(partenaireId);
  if (!p || p.id === utilisateur.id) throw new ErreurApi(404, 'Conversation introuvable');
  const messages = await depot.fil(utilisateur.id, partenaireId);
  // Rien en commun et jamais écrit : cette personne « n'existe pas » pour lui (anti-IDOR)
  const peut = p.actif && await depot.peutEcrire(utilisateur, partenaireId);
  if (messages.length === 0 && !peut) throw new ErreurApi(404, 'Conversation introuvable');
  const { parMoi } = await depot.bloque(utilisateur.id, partenaireId);
  return { partenaire: { id: p.id, pseudo: p.pseudo, role: p.role, avatar: p.avatar }, peutRepondre: peut, bloque: parMoi, messages };
}

export async function envoyer(utilisateur, partenaireId, { texte: contenu } = {}) {
  identifiant(partenaireId, 'Destinataire');
  const propre = texte(contenu, 'Le message', TEXTE_MAX);
  const p = await depot.partenaire(partenaireId);
  if (!p || p.id === utilisateur.id || !p.actif || !(await depot.peutEcrire(utilisateur, partenaireId))) {
    throw new ErreurApi(404, 'Destinataire introuvable');
  }
  const { message, dejaNonLus } = await depot.envoyer(utilisateur.id, partenaireId, propre);
  notifier([p.id], 'MESSAGE', {
    titre: 'Nouveau message de {pseudo}', texte: '{extrait}', lien: p.role === 'JOUEUR' ? '/profil/messages' : '/createur/messages',
    valeurs: { pseudo: utilisateur.pseudo, extrait: propre.length > 140 ? `${propre.slice(0, 139)}…` : propre },
  });
  // Un e-mail au premier message non lu seulement : pas un e-mail par message
  if (dejaNonLus === 0) {
    envoyerCourriel({
      a: p.email,
      langue: p.langue,
      sujet: 'Nouveau message de {pseudo}',
      texte: 'Bonjour {pseudo2},\n\n{pseudo} vous a écrit :\n\n« {v1}{v2} »\n\nPour lire et répondre :\n{v3}',
      valeurs: { pseudo: utilisateur.pseudo, pseudo2: p.pseudo, v1: propre.slice(0, 300), v2: propre.length > 300 ? '…' : '', v3: lienMessages(p.role) },
    }).catch(() => {});
  }
  return message;
}

// Chercher à qui écrire : 2 caractères au moins
export async function rechercher(utilisateur, q) {
  const motif = typeof q === 'string' ? q.trim() : '';
  if (motif.length < 2) return [];
  if (motif.length > 30) throw new ErreurApi(400, 'Recherche : 30 caractères au plus');
  return depot.rechercher(utilisateur, motif);
}

// Bloquer (ou débloquer) quelqu'un : il ne peut plus nous écrire, nous non plus ; ses messages ne comptent plus
export async function bloquer(utilisateur, id, oui) {
  identifiant(id, 'Personne');
  const p = await depot.partenaire(id);
  if (!p || p.id === utilisateur.id) throw new ErreurApi(404, 'Personne introuvable');
  if (oui && p.role === 'ADMIN') throw new ErreurApi(409, 'On ne bloque pas l’administration : signalez plutôt le message');
  await depot.bloquer(utilisateur.id, id, oui);
  return { bloque: oui };
}

export async function compteurs(utilisateur) {
  const [messages, avis] = await Promise.all([
    depot.nonLus(utilisateur.id),
    utilisateur.role === 'JOUEUR' ? depot.avisNonVus(utilisateur.id) : 0,
  ]);
  return { messages, avis };
}

// ---------- Avis à une classe ----------

async function maClasse(utilisateur, id) {
  identifiant(id, 'Classe');
  const classe = await trouverClasse(id, utilisateur.id);
  if (!classe) throw new ErreurApi(404, 'Classe introuvable');
  return classe;
}

export async function avisDeLaClasse(utilisateur, id) {
  await maClasse(utilisateur, id);
  return depot.avisDeLaClasse(id);
}

export async function publierAvis(utilisateur, id, { titre, texte: contenu, courriel = false } = {}) {
  const classe = await maClasse(utilisateur, id);
  const t = texte(titre, 'Le titre', 120);
  const c = texte(contenu, 'Le texte', TEXTE_MAX);
  if (typeof courriel !== 'boolean') throw new ErreurApi(400, 'courriel : true ou false');
  const avis = await depot.creerAvis(id, utilisateur.id, t, c);
  depot.courrielsDeLaClasse(id).then((eleves) => notifier(eleves.map((e) => e.id), 'CLASSE', {
    titre: '{nom} : nouvel avis', texte: '{titre}', lien: '/profil/classes', valeurs: { nom: classe.nom, titre: t },
  })).catch(() => {});
  if (courriel) {
    const eleves = await depot.courrielsDeLaClasse(id);
    for (let i = 0; i < eleves.length; i += 10) {
      await Promise.all(eleves.slice(i, i + 10).map((e) => envoyerCourriel({
        a: e.email,
        langue: e.langue,
        sujet: '{nom} : {t}',
        texte: 'Bonjour {pseudo},\n\n{pseudo2} a publié un avis pour la classe « {nom} » :\n\n{t}\n\n{c}\n\nRetrouvez-le dans « Mes classes » :\n{urlSite}/profil/classes',
      valeurs: { nom: classe.nom, t, pseudo: e.pseudo, pseudo2: utilisateur.pseudo, c, urlSite: config.urlSite },
      }).catch(() => {})));
    }
    avis.courriels = eleves.length;
  }
  return avis;
}

export async function supprimerAvis(utilisateur, id, avisId) {
  await maClasse(utilisateur, id);
  identifiant(avisId, 'Avis');
  if (!(await depot.supprimerAvis(id, avisId))) throw new ErreurApi(404, 'Avis introuvable');
}

export const mesAvis = (utilisateur) => depot.mesAvis(utilisateur.id);
