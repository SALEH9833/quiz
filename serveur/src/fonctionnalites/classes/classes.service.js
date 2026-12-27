import { randomInt } from 'node:crypto';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { config } from '../../config.js';
import { envoyerCourriel } from '../../courriel.js';
import { hacheInutilisable, lienBienvenue, DUREE_ACTIVATION_JOURS } from '../comptes/comptes.service.js';
import * as depot from './classes.depot.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';     // sans 0/O ni 1/I/L : on les confond en les recopiant
const CODE = /^[A-Z2-9]{8}$/;
export const IMPORT_MAX = 200;                          // sous la limite gratuite de Brevo (300 e-mails par jour)

function identifiant(valeur, nom) {
  if (typeof valeur !== 'string' || !UUID.test(valeur)) throw new ErreurApi(404, '{nom} introuvable', undefined, { nom });
  return valeur;
}

function nomDeClasse(nom) {
  const propre = typeof nom === 'string' ? nom.trim().replace(/\s+/g, ' ') : '';
  if (propre.length < 2 || propre.length > 60) throw new ErreurApi(400, 'Le nom de la classe : 2 à 60 caractères');
  return propre;
}

const nouveauCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

// Un code d'invitation libre (on recommence si, par malchance, il est déjà pris)
async function avecCode(action) {
  for (let essai = 0; essai < 10; essai++) {
    try {
      return await action(nouveauCode());
    } catch (err) {
      if (err.code !== '23505' || !String(err.constraint ?? '').includes('code')) throw err;
    }
  }
  throw new ErreurApi(503, 'Impossible de créer un code : réessayez');
}

async function maClasse(utilisateur, id) {
  identifiant(id, 'Classe');
  const classe = await depot.trouverClasse(id, utilisateur.id);
  if (!classe) throw new ErreurApi(404, 'Classe introuvable');
  return classe;
}

const doublonNom = (err) => {
  if (err.code === '23505' && String(err.constraint ?? '').includes('nom')) throw new ErreurApi(409, 'Vous avez déjà une classe avec ce nom');
  throw err;
};

// ---------- Le professeur ----------

export function lister(utilisateur) {
  return depot.listerClasses(utilisateur.id);
}

export async function creer(utilisateur, { nom } = {}) {
  const propre = nomDeClasse(nom);
  return avecCode((code) => depot.creerClasse(utilisateur.id, propre, code)).catch(doublonNom);
}

export async function obtenir(utilisateur, id) {
  const classe = await maClasse(utilisateur, id);
  return { classe, eleves: await depot.elevesDeLaClasse(id) };
}

export async function renommer(utilisateur, id, { nom } = {}) {
  await maClasse(utilisateur, id);
  await depot.renommerClasse(id, nomDeClasse(nom)).catch(doublonNom);
}

export async function supprimer(utilisateur, id) {
  await maClasse(utilisateur, id);
  await depot.supprimerClasse(id);           // les comptes des élèves restent
}

export async function nouveauCodeInvitation(utilisateur, id) {
  await maClasse(utilisateur, id);
  const r = await avecCode((code) => depot.changerCode(id, code));
  return { code: r.code_invitation };
}

export async function fermerInvitation(utilisateur, id) {
  await maClasse(utilisateur, id);
  await depot.changerCode(id, null);
}

export async function retirer(utilisateur, id, eleveId) {
  await maClasse(utilisateur, id);
  identifiant(eleveId, 'Élève');
  if (!(await depot.retirerEleve(id, eleveId))) throw new ErreurApi(404, 'Élève introuvable dans cette classe');
}

// ---------- Importer une liste d'élèves ----------

const NOM = /^[\p{L}][\p{L}\p{M} '’.-]{0,49}$/u;
function personne(e, i) {
  const ligne = `Élève ${i + 1}`;
  const prenom = typeof e?.prenom === 'string' ? e.prenom.trim().replace(/\s+/g, ' ') : '';
  const nom = typeof e?.nom === 'string' ? e.nom.trim().replace(/\s+/g, ' ') : '';
  const email = typeof e?.email === 'string' ? e.email.trim().toLowerCase() : '';
  if (!NOM.test(prenom)) throw new ErreurApi(400, '{ligne} : le prénom (lettres, 50 au plus)', undefined, { ligne });
  if (nom && !NOM.test(nom)) throw new ErreurApi(400, '{ligne} : le nom (lettres, 50 au plus)', undefined, { ligne });
  if (email.length > 255 || !EMAIL.test(email)) throw new ErreurApi(400, '{ligne} : adresse e-mail invalide', undefined, { ligne });
  return { prenom, nom: nom || null, email };
}

// « Amina Benali » → amina_b ; déjà pris → amina_b2, amina_b3…
function basePseudo({ prenom, nom }) {
  const simple = (t) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  let base = simple(prenom).slice(0, 20) + (nom ? `_${simple(nom).slice(0, 1)}` : '');
  if (base.replace(/_/g, '').length < 2) base = `eleve${base}`;
  return base.padEnd(3, '0').slice(0, 26);
}
async function pseudoLibre(e, c) {
  const base = basePseudo(e);
  if (!(await depot.pseudoPris(base, c))) return base;
  for (let n = 2; n < 1000; n++) {
    if (!(await depot.pseudoPris(`${base}${n}`, c))) return `${base}${n}`;
  }
  return `${base}${randomInt(1000, 9999)}`;
}

export async function importer(utilisateur, id, { eleves } = {}) {
  const classe = await maClasse(utilisateur, id);
  if (!Array.isArray(eleves) || eleves.length === 0) throw new ErreurApi(400, 'Aucun élève à importer');
  if (eleves.length > IMPORT_MAX) throw new ErreurApi(400, '{IMPORT_MAX} élèves au plus par import', undefined, { IMPORT_MAX });
  const liste = eleves.map(personne);
  const vus = new Set();
  for (const [i, e] of liste.entries()) {
    if (vus.has(e.email)) throw new ErreurApi(400, 'Élève {v1} : l’adresse {email} est déjà dans la liste', undefined, { v1: i + 1, email: e.email });
    vus.add(e.email);
  }
  const resultats = await depot.importerEleves(id, liste, { pseudoLibre, hache: hacheInutilisable });

  // Les e-mails : un lien pour choisir son mot de passe (compte créé), ou une simple nouvelle (compte existant)
  const aPrevenir = resultats.filter((r) => r.compte && !r.deja);
  for (let i = 0; i < aPrevenir.length; i += 10) {
    await Promise.all(aPrevenir.slice(i, i + 10).map((r) => prevenir(r, classe, utilisateur)));
  }
  return {
    crees: resultats.filter((r) => r.cree).length,
    ajoutes: resultats.filter((r) => r.compte && !r.cree && !r.deja).length,
    deja: resultats.filter((r) => r.deja).length,
    erreurs: resultats.filter((r) => r.erreur).map((r) => ({ email: r.email, erreur: r.erreur })),
  };
}

async function prevenir(r, classe, professeur) {
  if (r.cree) {
    const { lien } = await lienBienvenue(r.compte.id);
    return envoyerCourriel({
      a: r.email,
    langue: r.compte.langue ?? professeur.langue,
      langue: professeur.langue,
      sujet: 'Votre professeur vous a inscrit dans la classe {nom}',
      texte: 'Bonjour {prenom},\n\n{pseudo} vous a inscrit dans la classe « {nom} » sur {urlSite}.\n\nPour activer votre compte et choisir votre mot de passe, ouvrez ce lien (valable {DUREE_ACTIVATION_JOURS} jours, une seule fois) :\n{v1}\n\nVotre pseudo : {pseudo2}\nVotre identifiant de connexion : cette adresse e-mail.\n\nSi vous ne connaissez pas ce professeur, ignorez ce message.',
      valeurs: { nom: classe.nom, prenom: r.prenom, pseudo: professeur.pseudo, urlSite: config.urlSite, DUREE_ACTIVATION_JOURS, v1: r.cree ? lien : '', pseudo2: r.compte.pseudo },
    });
  }
  return envoyerCourriel({
    a: r.email,
    sujet: 'Vous avez été ajouté à la classe {nom}',
    texte: 'Bonjour {pseudo},\n\n{pseudo2} vous a ajouté à la classe « {nom} ».\n\nVous la retrouvez dans votre espace : {urlSite}/profil/classes',
      valeurs: { nom: classe.nom, pseudo: r.compte.pseudo, pseudo2: professeur.pseudo, urlSite: config.urlSite },
  });
}

// Le lien d'activation n'est pas arrivé, ou il a expiré : le professeur en renvoie un nouveau
export async function renvoyerActivation(utilisateur, id, eleveId) {
  const classe = await maClasse(utilisateur, id);
  identifiant(eleveId, 'Élève');
  const eleve = await depot.eleveDeLaClasse(id, eleveId);
  if (!eleve) throw new ErreurApi(404, 'Élève introuvable dans cette classe');
  if (!eleve.compte_cree || eleve.mot_de_passe_choisi) throw new ErreurApi(409, 'Ce compte est déjà activé', 'DEJA_ACTIVE');
  await prevenir({ cree: true, compte: eleve, email: eleve.email, prenom: eleve.prenom ?? eleve.pseudo }, classe, utilisateur);
}

// ---------- L'élève ----------

function codeValide(code) {
  const propre = typeof code === 'string' ? code.trim().toUpperCase() : '';
  if (!CODE.test(propre)) throw new ErreurApi(404, 'Code de classe inconnu');
  return propre;
}

export async function infosInvitation(code) {
  const classe = await depot.classeParCode(codeValide(code));
  if (!classe) throw new ErreurApi(404, 'Code de classe inconnu');
  return { nom: classe.nom, professeur: classe.professeur, nombreEleves: classe.nombre_eleves };
}

export async function rejoindre(utilisateur, code) {
  if (utilisateur.role !== 'JOUEUR') throw new ErreurApi(403, 'Seul un compte élève rejoint une classe');
  const classe = await depot.classeParCode(codeValide(code));
  if (!classe) throw new ErreurApi(404, 'Code de classe inconnu');
  // Un élève n'a qu'une classe ; pour changer, c'est le professeur qui le retire de l'ancienne
  const actuelle = await depot.classeDeLEleve(utilisateur.id);
  if (actuelle && actuelle.id !== classe.id) {
    throw new ErreurApi(409, 'Vous êtes déjà dans la classe « {nom} » : un élève n\'a qu\'une classe. Demandez à {professeur} de vous en retirer pour changer.', 'DEJA_UNE_CLASSE', { nom: actuelle.nom, professeur: actuelle.professeur });
  }
  const nouveau = await depot.rejoindre(classe.id, utilisateur.id);
  return { classeId: classe.id, nom: classe.nom, professeur: classe.professeur, deja: !nouveau };
}

export function mesClasses(utilisateur) {
  return depot.mesClasses(utilisateur.id);
}


// ---------- Devoirs de classe ----------

// L'élève ouvre un devoir de sa classe : il y entre sous son nom (pas de code à taper)
export async function ouvrirDevoir(utilisateur, sessionId, appareil) {
  identifiant(sessionId, 'Devoir');
  const devoir = await depot.devoirDeLEleve(sessionId, utilisateur.id);
  if (!devoir || !devoir.devoir) throw new ErreurApi(404, 'Devoir introuvable');
  if (!devoir.ouverte) throw new ErreurApi(409, 'Ce devoir est fermé', 'FERMEE');
  const participantId = await depot.participantEleve(sessionId, utilisateur.id, appareil);
  return { participantId, code: devoir.code };
}

const statutDevoir = (d) => {
  if (d.exclue_le) return 'EXCLU';
  if (d.terminee_le) return 'RENDU';
  if (d.partie_id) return 'EN_COURS';
  if (!d.ouverte || d.delai_depasse) return 'MANQUE';
  return 'A_FAIRE';
};

export async function mesDevoirs(utilisateur) {
  const devoirs = await depot.mesDevoirs(utilisateur.id);
  return devoirs.map((d) => ({ ...d, statut: statutDevoir(d) }));
}

// Le tableau de notes : une ligne par élève, une colonne par devoir donné à la classe
export async function notes(utilisateur, id) {
  const classe = await maClasse(utilisateur, id);
  const [eleves, devoirs, resultats] = await Promise.all([depot.elevesDeLaClasse(id), depot.devoirsDeLaClasse(id), depot.notesDeLaClasse(id)]);
  const parEleve = new Map();
  for (const r of resultats) parEleve.set(`${r.eleve_id}|${r.session_id}`, r);
  return {
    classe,
    devoirs,
    eleves: eleves.map((e) => ({
      id: e.id, pseudo: e.pseudo, prenom: e.prenom, nom: e.nom,
      notes: devoirs.map((d) => {
        const r = parEleve.get(`${e.id}|${d.id}`);
        if (!r) return null;
        return { rendu: Boolean(r.terminee_le), exclu: Boolean(r.exclue_le), pointsObtenus: r.points_obtenus, score: r.score };
      }),
    })),
  };
}
