// Les cours : un professeur écrit un cours, le range dans un domaine (une catégorie commune) et un module,
// le découpe en chapitres (chacun avec son niveau et, s'il veut, un mini-quiz), lui attache ses quiz publics
// pour s'entraîner, et le publie lui-même. Tout le monde cherche les cours par titre, module,
// niveau ou professeur. L'administration peut masquer un cours qui ne va pas.
import { Router } from 'express';
import { requete, transaction } from '../../db.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerRole } from '../../middlewares/droits.js';
import { URL_IMAGE } from '../images/images.js';
import { COURRIELS_MAX, envoyerCourriel } from '../../courriel.js';
import { notifier } from '../notifications/notifications.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PSEUDO = /^[A-Za-z0-9_]{3,30}$/;
const NIVEAUX = ['FACILE', 'MOYEN', 'DIFFICILE'];
const PAR_PAGE = 12;
const QUIZ_MAX = 20;
export const CONTENU_MAX = 30000;
export const CHAPITRES_MAX = 30;
export const CHAPITRE_MAX = 20000;

// Un cours visible de tous : publié, pas masqué, d'un professeur actif
const VISIBLE = `c.publie AND NOT c.masque AND u.actif`;
const COLONNES_CARTE = `c.id, c.titre, c.resume, c.module, c.niveau, c.image, c.publie_le, u.pseudo AS professeur, u.avatar AS avatar_professeur,
  c.categorie_id, (SELECT nom FROM categorie WHERE id = c.categorie_id) AS domaine,
  (SELECT count(*)::int FROM chapitre WHERE cours_id = c.id) AS nombre_chapitres,
  (SELECT count(*)::int FROM cours_quiz cq JOIN quiz q ON q.id = cq.quiz_id
   WHERE cq.cours_id = c.id AND q.statut = 'PUBLIE' AND q.mode = 'PUBLIC') AS nombre_quiz`;
const echapper = (t) => t?.replace(/[\\%_]/g, (x) => `\\${x}`) ?? null;

function texte(v, max, nom, min = 0) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') throw new ErreurApi(400, '{nom} : un texte est attendu', undefined, { nom });
  const t = v.trim();
  if (t.length > max) throw new ErreurApi(400, '{nom} : {max} caractères au plus', undefined, { nom, max });
  if (t.length < min) throw new ErreurApi(400, '{nom} : {min} caractères au moins', undefined, { nom, min });
  return t;
}
const filtre = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

export const routesCours = Router();

// Public : chercher des cours (titre, résumé, module ou professeur), par module, niveau ou professeur
routesCours.get('/cours', async (req, res) => {
  const q = echapper(filtre(req.query.q, 80));
  const module = echapper(filtre(req.query.module, 100));
  const niveau = NIVEAUX.includes(req.query.niveau) ? req.query.niveau : null;
  const prof = filtre(req.query.prof, 30);
  const domaine = UUID.test(req.query.domaine ?? '') ? req.query.domaine : null;
  const page = Math.max(1, Math.min(1000, Number.parseInt(req.query.page, 10) || 1));
  const conditions = `FROM cours c JOIN utilisateur u ON u.id = c.professeur_id WHERE ${VISIBLE}
    AND ($1::text IS NULL OR c.titre ILIKE '%' || $1 || '%' OR c.resume ILIKE '%' || $1 || '%'
         OR c.module ILIKE '%' || $1 || '%' OR u.pseudo ILIKE '%' || $1 || '%'
         OR EXISTS (SELECT 1 FROM chapitre ch WHERE ch.cours_id = c.id AND ch.titre ILIKE '%' || $1 || '%'))
    AND ($2::text IS NULL OR lower(c.module) = lower($2))
    AND ($3::text IS NULL OR c.niveau = $3)
    AND ($4::text IS NULL OR lower(u.pseudo) = lower($4))
    AND ($5::uuid IS NULL OR c.categorie_id = $5)`;
  // Le module est comparé tel quel (pas de joker) : on enlève l'échappement ajouté pour ILIKE
  const params = [q, module?.replace(/\\(.)/g, '$1') ?? null, niveau, prof, domaine];
  const [{ rows: cours }, { rows: [{ total }] }] = await Promise.all([
    requete(`SELECT ${COLONNES_CARTE} ${conditions} ORDER BY c.publie_le DESC LIMIT ${PAR_PAGE} OFFSET $6`, [...params, (page - 1) * PAR_PAGE]),
    requete(`SELECT count(*)::int AS total ${conditions}`, params),
  ]);
  res.json({ cours, total, page, pages: Math.max(1, Math.ceil(total / PAR_PAGE)) });
});

// Public : les modules (avec le nombre de cours et de professeurs), les plus fournis d'abord
routesCours.get('/cours/modules', async (req, res) => {
  const { rows } = await requete(
    `SELECT min(c.module) AS module, count(*)::int AS cours, count(DISTINCT c.professeur_id)::int AS profs
     FROM cours c JOIN utilisateur u ON u.id = c.professeur_id WHERE ${VISIBLE}
     GROUP BY lower(c.module) ORDER BY cours DESC, module LIMIT 100`
  );
  res.json(rows);
});

// Public : les domaines qui ont des cours, avec leurs modules (Programmation : JavaScript, Python…)
routesCours.get('/cours/domaines', async (req, res) => {
  const { rows } = await requete(
    `SELECT k.id, k.nom, count(*)::int AS cours,
            (array_agg(DISTINCT c.module))[1:20] AS modules
     FROM cours c JOIN utilisateur u ON u.id = c.professeur_id JOIN categorie k ON k.id = c.categorie_id
     WHERE ${VISIBLE} GROUP BY k.id, k.nom ORDER BY cours DESC, k.nom LIMIT 50`
  );
  res.json(rows);
});

// Un cours : visible de tous s'il est publié ; son professeur et l'administration le voient toujours
routesCours.get('/cours/:id', async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Cours introuvable');
  const { rows: [c] } = await requete(
    `SELECT ${COLONNES_CARTE}, c.contenu, c.publie, c.masque, c.modifie_le, c.professeur_id, u.matiere AS matiere_professeur,
            ${VISIBLE} AS visible
     FROM cours c JOIN utilisateur u ON u.id = c.professeur_id WHERE c.id = $1`,
    [req.params.id]
  );
  const moi = req.utilisateur?.id;
  const admin = req.utilisateur?.role === 'ADMIN';
  if (!c || (!c.visible && c.professeur_id !== moi && !admin)) throw new ErreurApi(404, 'Cours introuvable');
  const { rows: quiz } = await requete(
    `SELECT q.id, q.titre, q.niveau, (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions
     FROM cours_quiz cq JOIN quiz q ON q.id = cq.quiz_id
     WHERE cq.cours_id = $1 AND q.statut = 'PUBLIE' AND q.mode = 'PUBLIC' ORDER BY cq.ordre`,
    [c.id]
  );
  const chapitres = await chapitresDuCours(c.id);
  const { professeur_id: auteur, visible, ...cours } = c;
  res.json({ ...cours, quiz, chapitres, auteur: auteur === moi, moderation: admin });
});

// ---------- L'administration : masquer ou remettre un cours ----------
routesCours.patch('/admin/cours/:id', exigerRole('ADMIN'), async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Cours introuvable');
  if (typeof req.body?.masque !== 'boolean') throw new ErreurApi(400, 'masque : vrai ou faux');
  const { rows: [c] } = await requete('UPDATE cours SET masque = $2 WHERE id = $1 RETURNING id, masque', [req.params.id, req.body.masque]);
  if (!c) throw new ErreurApi(404, 'Cours introuvable');
  res.json(c);
});

// ---------- Le professeur : ses cours ----------
const prof = Router();
prof.use(exigerRole('CREATEUR', 'ADMIN'));

prof.get('/', async (req, res) => {
  const { rows } = await requete(
    `SELECT c.id, c.titre, c.module, c.niveau, c.publie, c.masque, c.modifie_le, c.publie_le,
            (SELECT nom FROM categorie WHERE id = c.categorie_id) AS domaine,
            (SELECT count(*)::int FROM chapitre WHERE cours_id = c.id) AS nombre_chapitres,
            (SELECT count(*)::int FROM cours_quiz WHERE cours_id = c.id) AS nombre_quiz
     FROM cours c WHERE c.professeur_id = $1 ORDER BY c.modifie_le DESC`,
    [req.utilisateur.id]
  );
  res.json(rows);
});

// Les modules qu'il a déjà utilisés et ceux du site (pour les suggestions)
prof.get('/modules', async (req, res) => {
  const { rows } = await requete(
    `SELECT min(module) AS module FROM cours WHERE professeur_id = $1 OR (publie AND NOT masque)
     GROUP BY lower(module) ORDER BY count(*) DESC LIMIT 100`,
    [req.utilisateur.id]
  );
  res.json(rows.map((r) => r.module));
});

// Les champs d'un cours, vérifiés
function valider(corps) {
  const c = corps ?? {};
  const titre = texte(c.titre, 120, 'Titre', 3);
  const resume = texte(c.resume, 300, 'Résumé');
  const module = texte(c.module, 100, 'Module', 2).replace(/\s+/g, ' ');
  if (!NIVEAUX.includes(c.niveau ?? 'FACILE')) throw new ErreurApi(400, 'Niveau : FACILE, MOYEN ou DIFFICILE');
  const image = texte(c.image, 80, 'Image') || null;
  if (image && !URL_IMAGE.test(image)) throw new ErreurApi(400, 'Image : envoyez une image depuis votre appareil');
  const contenu = texte(c.contenu, CONTENU_MAX, 'Contenu');
  const publie = c.publie ?? false;
  if (typeof publie !== 'boolean') throw new ErreurApi(400, 'Publié : vrai ou faux');
  const categorieId = c.categorieId ?? null;
  if (categorieId !== null && (typeof categorieId !== 'string' || !UUID.test(categorieId))) throw new ErreurApi(400, 'Domaine : une catégorie de la liste');
  const chapitres = validerChapitres(c.chapitres);
  const longueur = contenu.length + chapitres.reduce((n, ch) => n + ch.contenu.length, 0);
  if (publie && longueur < 50) throw new ErreurApi(400, 'Pour publier, écrivez au moins 50 caractères de contenu');
  const quizIds = c.quizIds ?? [];
  if (!Array.isArray(quizIds) || quizIds.length > QUIZ_MAX || quizIds.some((id) => typeof id !== 'string' || !UUID.test(id))) {
    throw new ErreurApi(400, 'Quiz : une liste de {QUIZ_MAX} identifiants au plus', undefined, { QUIZ_MAX });
  }
  if (new Set(quizIds).size !== quizIds.length) throw new ErreurApi(400, 'Quiz : chacun une seule fois');
  return { titre, resume, module, niveau: c.niveau ?? 'FACILE', image, contenu, publie, quizIds, categorieId, chapitres };
}

// Les chapitres, dans l'ordre : titre, niveau, texte et mini-quiz facultatif
function validerChapitres(liste) {
  if (liste === undefined || liste === null) return [];
  if (!Array.isArray(liste) || liste.length > CHAPITRES_MAX) throw new ErreurApi(400, 'Chapitres : {CHAPITRES_MAX} au plus', undefined, { CHAPITRES_MAX });
  return liste.map((ch, i) => {
    if (!ch || typeof ch !== 'object') throw new ErreurApi(400, 'Chapitre {v1} : invalide', undefined, { v1: i + 1 });
    const titre = texte(ch.titre, 120, `Chapitre ${i + 1}, titre`, 2);
    const niveau = ch.niveau ?? 'FACILE';
    if (!NIVEAUX.includes(niveau)) throw new ErreurApi(400, 'Chapitre {v1} : niveau FACILE, MOYEN ou DIFFICILE', undefined, { v1: i + 1 });
    const contenu = texte(ch.contenu, CHAPITRE_MAX, `Chapitre ${i + 1}, contenu`);
    const quizId = ch.quizId ?? null;
    if (quizId !== null && (typeof quizId !== 'string' || !UUID.test(quizId))) throw new ErreurApi(400, 'Chapitre {v1} : mini-quiz invalide', undefined, { v1: i + 1 });
    return { titre, niveau, contenu, quizId };
  });
}

// Le domaine : une catégorie commune du site (pas celle, personnelle, d'un professeur)
async function verifierDomaine(client, categorieId) {
  if (!categorieId) return;
  const { rowCount } = await client.query('SELECT 1 FROM categorie WHERE id = $1 AND cree_par IS NULL', [categorieId]);
  if (!rowCount) throw new ErreurApi(400, 'Domaine : choisissez une catégorie de la liste');
}

async function enregistrerChapitres(client, coursId, chapitres) {
  await client.query('DELETE FROM chapitre WHERE cours_id = $1', [coursId]);
  for (const [i, ch] of chapitres.entries()) {
    await client.query(
      'INSERT INTO chapitre (cours_id, ordre, titre, niveau, contenu, quiz_id) VALUES ($1, $2, $3, $4, $5, $6)',
      [coursId, i + 1, ch.titre, ch.niveau, ch.contenu, ch.quizId]
    );
  }
}

// Les chapitres d'un cours, avec leur mini-quiz s'il est encore publié et public
async function chapitresDuCours(coursId) {
  const { rows } = await requete(
    `SELECT ch.id, ch.ordre, ch.titre, ch.niveau, ch.contenu,
            CASE WHEN q.id IS NOT NULL THEN json_build_object('id', q.id, 'titre', q.titre,
              'nombreQuestions', (SELECT count(*)::int FROM question WHERE quiz_id = q.id)) END AS quiz
     FROM chapitre ch LEFT JOIN quiz q ON q.id = ch.quiz_id AND q.statut = 'PUBLIE' AND q.mode = 'PUBLIC'
     WHERE ch.cours_id = $1 ORDER BY ch.ordre`,
    [coursId]
  );
  return rows;
}

// Les quiz attachés : seulement SES quiz publics publiés (on ne s'entraîne pas sur un brouillon)
async function verifierQuiz(client, professeurId, quizIds) {
  if (quizIds.length === 0) return;
  const { rows } = await client.query(
    `SELECT id FROM quiz WHERE id = ANY($1::uuid[]) AND createur_id = $2 AND statut = 'PUBLIE' AND mode = 'PUBLIC'`,
    [quizIds, professeurId]
  );
  if (rows.length !== quizIds.length) throw new ErreurApi(400, 'Quiz : seulement vos propres quiz publiés');
}

async function enregistrerQuiz(client, coursId, quizIds) {
  await client.query('DELETE FROM cours_quiz WHERE cours_id = $1', [coursId]);
  if (quizIds.length) {
    await client.query(
      `INSERT INTO cours_quiz (cours_id, quiz_id, ordre) SELECT $1, id, ord::smallint FROM unnest($2::uuid[]) WITH ORDINALITY AS t(id, ord)`,
      [coursId, quizIds]
    );
  }
}

async function coursDuProf(id, professeurId) {
  if (!UUID.test(id)) throw new ErreurApi(404, 'Cours introuvable');
  const { rows: [c] } = await requete('SELECT id, publie, publie_le FROM cours WHERE id = $1 AND professeur_id = $2', [id, professeurId]);
  if (!c) throw new ErreurApi(404, 'Cours introuvable');
  return c;
}

prof.get('/:id', async (req, res) => {
  await coursDuProf(req.params.id, req.utilisateur.id);
  const { rows: [c] } = await requete(
    `SELECT c.id, c.titre, c.resume, c.module, c.niveau, c.image, c.contenu, c.publie, c.masque, c.modifie_le, c.categorie_id,
            COALESCE((SELECT array_agg(quiz_id ORDER BY ordre) FROM cours_quiz WHERE cours_id = c.id), '{}') AS quiz_ids,
            COALESCE((SELECT json_agg(json_build_object('titre', titre, 'niveau', niveau, 'contenu', contenu, 'quizId', quiz_id) ORDER BY ordre)
                      FROM chapitre WHERE cours_id = c.id), '[]') AS chapitres
     FROM cours c WHERE c.id = $1`,
    [req.params.id]
  );
  res.json(c);
});

prof.post('/', async (req, res) => {
  const v = valider(req.body);
  const cours = await transaction(async (client) => {
    await verifierQuiz(client, req.utilisateur.id, v.quizIds);
    await verifierQuiz(client, req.utilisateur.id, [...new Set(v.chapitres.map((ch) => ch.quizId).filter(Boolean))]);
    await verifierDomaine(client, v.categorieId);
    const { rows: [c] } = await client.query(
      `INSERT INTO cours (professeur_id, titre, resume, module, niveau, image, contenu, publie, publie_le, categorie_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CASE WHEN $8 THEN now() END, $9) RETURNING id, publie`,
      [req.utilisateur.id, v.titre, v.resume, v.module, v.niveau, v.image, v.contenu, v.publie, v.categorieId]
    );
    await enregistrerQuiz(client, c.id, v.quizIds);
    await enregistrerChapitres(client, c.id, v.chapitres);
    return c;
  });
  if (cours.publie) prevenirAbonnesCours(cours.id).catch((err) => console.error('Abonnés non prévenus :', err.message));
  res.status(201).json(cours);
});

prof.put('/:id', async (req, res) => {
  const avant = await coursDuProf(req.params.id, req.utilisateur.id);
  const v = valider(req.body);
  const cours = await transaction(async (client) => {
    await verifierQuiz(client, req.utilisateur.id, v.quizIds);
    await verifierQuiz(client, req.utilisateur.id, [...new Set(v.chapitres.map((ch) => ch.quizId).filter(Boolean))]);
    await verifierDomaine(client, v.categorieId);
    const { rows: [c] } = await client.query(
      `UPDATE cours SET titre = $2, resume = $3, module = $4, niveau = $5, image = $6, contenu = $7, publie = $8,
              publie_le = CASE WHEN $8 THEN COALESCE(publie_le, now()) ELSE publie_le END, modifie_le = now(), categorie_id = $9
       WHERE id = $1 RETURNING id, publie`,
      [req.params.id, v.titre, v.resume, v.module, v.niveau, v.image, v.contenu, v.publie, v.categorieId]
    );
    await enregistrerQuiz(client, c.id, v.quizIds);
    await enregistrerChapitres(client, c.id, v.chapitres);
    return c;
  });
  // Prévenir seulement à la toute première publication (pas à chaque correction)
  if (cours.publie && !avant.publie_le) prevenirAbonnesCours(cours.id).catch((err) => console.error('Abonnés non prévenus :', err.message));
  res.json(cours);
});

prof.delete('/:id', async (req, res) => {
  await coursDuProf(req.params.id, req.utilisateur.id);
  await requete('DELETE FROM cours WHERE id = $1', [req.params.id]);
  res.status(204).end();
});

routesCours.use('/createur/cours', prof);

// Les cours d'un professeur, pour sa page publique
export async function coursDuProfesseur(pseudo) {
  if (!PSEUDO.test(pseudo)) return [];
  const { rows } = await requete(
    `SELECT ${COLONNES_CARTE} FROM cours c JOIN utilisateur u ON u.id = c.professeur_id
     WHERE ${VISIBLE} AND lower(u.pseudo) = lower($1) ORDER BY c.publie_le DESC LIMIT 100`,
    [pseudo]
  );
  return rows;
}

// Un nouveau cours publié : un e-mail aux abonnés qui le veulent (200 au plus)
export async function prevenirAbonnesCours(coursId) {
  const { rows: [c] } = await requete(
    `SELECT c.id, c.titre, u.pseudo, u.id AS professeur_id FROM cours c JOIN utilisateur u ON u.id = c.professeur_id
     WHERE c.id = $1 AND ${VISIBLE} AND u.profil_public`,
    [coursId]
  );
  if (!c) return 0;
  const { rows: abonnes } = await requete(
    `SELECT u.id, u.email, u.langue FROM abonnement a JOIN utilisateur u ON u.id = a.abonne_id
     WHERE a.professeur_id = $1 AND a.courriels AND u.actif ORDER BY a.cree_le LIMIT ${COURRIELS_MAX}`,
    [c.professeur_id]
  );
  notifier(abonnes.map((a) => a.id), 'ABONNEMENT', {
    titre: 'Nouveau cours de {pseudo}', texte: '{titre}', lien: `/cours/${c.id}`, valeurs: { pseudo: c.pseudo, titre: c.titre },
  });
  for (const { email, langue } of abonnes) {
    await envoyerCourriel({
      a: email,
      langue,
      sujet: 'Nouveau cours de {pseudo} : {titre}',
      texte: 'Bonjour,\n\n{pseudo} vient de publier un nouveau cours : « {titre} ».\n\nPour le lire : {urlSite}/cours/{id}\n\nVous recevez cet e-mail parce que vous suivez {pseudo}. Pour ne plus en recevoir : {urlSite}/profil/abonnements',
      valeurs: { pseudo: c.pseudo, titre: c.titre, urlSite: config.urlSite, id: c.id },
    });
  }
  return abonnes.length;
}
