// Les profils publics des professeurs et les abonnements.
// Un professeur remplit son profil (bio, matière, établissement, le contact qu'il veut montrer) ;
// tout le monde voit sa page et ses quiz publics ; un compte connecté s'abonne, voit les nouveaux
// quiz de ses professeurs dans son fil, et reçoit un e-mail à chaque nouveau quiz s'il le veut.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requete } from '../../db.js';
import { config } from '../../config.js';
import { ErreurApi } from '../../middlewares/erreurs.js';
import { exigerRole } from '../../middlewares/droits.js';
import { exigerConnexion } from '../../middlewares/authentification.js';
import { COURRIELS_MAX, envoyerCourriel } from '../../courriel.js';
import { coursDuProfesseur } from '../cours/cours.js';
import { notifier } from '../notifications/notifications.js';

const PAR_PAGE = 12;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PSEUDO = /^[A-Za-z0-9_]{3,30}$/;
const COURRIEL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const WHATSAPP = /^\+?[0-9]{8,15}$/;
const LIEN = /^https:\/\/[^\s<>"']{3,490}$/;

// Un professeur visible : compte actif, professeur ou administrateur, profil public
const PROF_VISIBLE = `u.actif AND u.role IN ('CREATEUR', 'ADMIN') AND u.profil_public`;
// Dans la liste : seulement ceux qui ont quelque chose à montrer (une présentation ou un quiz public)
const PROF_PRESENTE = `(u.bio IS NOT NULL OR EXISTS (SELECT 1 FROM quiz q WHERE q.createur_id = u.id AND q.statut = 'PUBLIE' AND q.mode = 'PUBLIC')
  OR EXISTS (SELECT 1 FROM cours c WHERE c.professeur_id = u.id AND c.publie AND NOT c.masque))`;
const QUIZ_PUBLIC = `q.statut = 'PUBLIE' AND q.mode = 'PUBLIC'`;
const CHIFFRES = `
  (SELECT count(*)::int FROM abonnement a WHERE a.professeur_id = u.id) AS abonnes,
  (SELECT count(*)::int FROM quiz q WHERE q.createur_id = u.id AND ${QUIZ_PUBLIC}) AS quiz,
  (SELECT count(*)::int FROM cours c WHERE c.professeur_id = u.id AND c.publie AND NOT c.masque) AS cours,
  (SELECT count(*)::int FROM recommandation r JOIN utilisateur ra ON ra.id = r.auteur_id
   WHERE r.professeur_id = u.id AND NOT r.masque AND ra.actif) AS recommandations`;
const COLONNES_LISTE = `u.pseudo, u.avatar, u.bio, u.matiere, u.etablissement, ${CHIFFRES}`;

function texte(v, max, nom) {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') throw new ErreurApi(400, '{nom} : un texte est attendu', undefined, { nom });
  const t = v.trim();
  if (t.length > max) throw new ErreurApi(400, '{nom} : {max} caractères au plus', undefined, { nom, max });
  return t || null;
}

// Le professeur visible qui a ce pseudo, ou 404
async function professeur(pseudo) {
  if (typeof pseudo !== 'string' || !PSEUDO.test(pseudo)) throw new ErreurApi(404, 'Professeur introuvable');
  const { rows: [p] } = await requete(
    `SELECT u.id, u.pseudo, u.avatar, u.bio, u.matiere, u.etablissement,
            u.contact_courriel, u.contact_whatsapp, u.contact_lien, ${CHIFFRES}
     FROM utilisateur u WHERE lower(u.pseudo) = lower($1) AND ${PROF_VISIBLE}`,
    [pseudo]
  );
  if (!p) throw new ErreurApi(404, 'Professeur introuvable');
  return p;
}

export const routesProfils = Router();

// Public : la liste des professeurs (les plus suivis d'abord), avec une recherche et un filtre par matière
routesProfils.get('/profs', async (req, res) => {
  const q = texte(req.query.q, 60, 'Recherche');
  const matiere = texte(req.query.matiere, 100, 'Matière');
  const page = Math.max(1, Math.min(1000, Number.parseInt(req.query.page, 10) || 1));
  const filtres = `FROM utilisateur u WHERE ${PROF_VISIBLE} AND ${PROF_PRESENTE}
    AND ($1::text IS NULL OR u.pseudo ILIKE '%' || $1 || '%' OR u.matiere ILIKE '%' || $1 || '%' OR u.etablissement ILIKE '%' || $1 || '%')
    AND ($2::text IS NULL OR u.matiere ILIKE '%' || $2 || '%')`;
  const echappe = (t) => t?.replace(/[\\%_]/g, (c) => `\\${c}`) ?? null;
  const params = [echappe(q), echappe(matiere)];
  const [{ rows: profs }, { rows: [{ total }] }] = await Promise.all([
    requete(
      `SELECT * FROM (SELECT ${COLONNES_LISTE} ${filtres}) t
       ORDER BY abonnes + recommandations DESC, quiz DESC, pseudo LIMIT ${PAR_PAGE} OFFSET $3`,
      [...params, (page - 1) * PAR_PAGE]
    ),
    requete(`SELECT count(*)::int AS total ${filtres}`, params),
  ]);
  res.json({ profs, total, page, pages: Math.max(1, Math.ceil(total / PAR_PAGE)) });
});

// Public : les matières des professeurs visibles (pour le filtre)
routesProfils.get('/profs/matieres', async (req, res) => {
  const { rows } = await requete(
    `SELECT min(u.matiere) AS matiere, count(*)::int AS profs FROM utilisateur u
     WHERE ${PROF_VISIBLE} AND ${PROF_PRESENTE} AND u.matiere IS NOT NULL GROUP BY lower(u.matiere) ORDER BY profs DESC, matiere LIMIT 50`
  );
  res.json(rows);
});

// Accueil : 4 professeurs à découvrir. Connecté : d'abord ceux qui enseignent ce qu'il joue
// (catégories de ses parties, sa classe exclue de rien) et qu'il ne suit pas encore ; puis les plus suivis et recommandés.
routesProfils.get('/profs/recommandes', async (req, res) => {
  const moi = req.utilisateur?.id ?? null;
  const { rows } = await requete(
    `WITH mes_categories AS (
       SELECT DISTINCT lower(c.nom) AS nom FROM partie p JOIN quiz q ON q.id = p.quiz_id JOIN categorie c ON c.id = q.categorie_id
       WHERE $1::uuid IS NOT NULL AND p.joueur_id = $1 AND p.terminee_le IS NOT NULL
     )
     SELECT * FROM (
     SELECT ${COLONNES_LISTE},
            EXISTS (SELECT 1 FROM quiz q JOIN categorie c ON c.id = q.categorie_id
                    WHERE q.createur_id = u.id AND ${QUIZ_PUBLIC} AND lower(c.nom) IN (SELECT nom FROM mes_categories)) AS proche
     FROM utilisateur u
     WHERE ${PROF_VISIBLE} AND ${PROF_PRESENTE} AND u.id IS DISTINCT FROM $1
       AND NOT EXISTS (SELECT 1 FROM abonnement a WHERE a.abonne_id = $1 AND a.professeur_id = u.id)
     ) t
     ORDER BY proche DESC, abonnes + 2 * recommandations DESC, quiz + cours DESC, pseudo
     LIMIT 4`,
    [moi]
  );
  res.json(rows.map(({ proche, ...p }) => ({ ...p, raison: proche ? 'Enseigne ce que vous jouez' : null })));
});

// Public : la page d'un professeur, ses quiz publics, et si la personne connectée est abonnée
routesProfils.get('/profs/:pseudo', async (req, res) => {
  const p = await professeur(req.params.pseudo);
  const moi = req.utilisateur?.id ?? null;
  const [{ rows: quiz }, { rows: [abo] }, cours, { rows: recommandations }] = await Promise.all([
    requete(
      `SELECT q.id, q.titre, q.description, q.niveau, q.publie_le, COALESCE(c.nom, 'Sans catégorie') AS categorie,
              (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions,
              (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = q.id) AS duree_totale,
              (SELECT count(*)::int FROM partie pa WHERE pa.quiz_id = q.id AND pa.terminee_le IS NOT NULL AND NOT pa.essai) AS parties
       FROM quiz q LEFT JOIN categorie c ON c.id = q.categorie_id
       WHERE q.createur_id = $1 AND ${QUIZ_PUBLIC} ORDER BY q.publie_le DESC LIMIT 100`,
      [p.id]
    ),
    requete('SELECT courriels FROM abonnement WHERE abonne_id = $1 AND professeur_id = $2', [req.utilisateur?.id ?? null, p.id]),
    coursDuProfesseur(p.pseudo),
    // Les recommandations visibles ; le professeur voit aussi celles qu'il a masquées
    requete(
      `SELECT r.id, r.texte, r.cree_le, r.masque, a.pseudo AS auteur, a.avatar AS avatar_auteur, r.auteur_id = $2 AS mienne
       FROM recommandation r JOIN utilisateur a ON a.id = r.auteur_id
       WHERE r.professeur_id = $1 AND a.actif AND (NOT r.masque OR $3)
       ORDER BY r.auteur_id = $2 DESC, r.cree_le DESC LIMIT 50`,
      [p.id, moi, moi === p.id]
    ),
  ]);
  const { id, contact_courriel: courriel, contact_whatsapp: whatsapp, contact_lien: lien, ...publics } = p;
  res.json({
    ...publics,
    contact: { courriel, whatsapp, lien },
    quiz,
    cours,
    recommandations: recommandations.map(({ mienne, ...r }) => ({ ...r, mienne })),
    maRecommandation: recommandations.find((r) => r.mienne)?.texte ?? null,
    abonne: Boolean(abo),
    courriels: abo?.courriels ?? false,
    moi: req.utilisateur?.id === id,
  });
});

async function nombreAbonnes(professeurId) {
  const { rows: [r] } = await requete('SELECT count(*)::int AS n FROM abonnement WHERE professeur_id = $1', [professeurId]);
  return r.n;
}

// S'abonner (avec ou sans e-mail à chaque nouveau quiz)
routesProfils.post('/profs/:pseudo/abonnement', exigerConnexion, async (req, res) => {
  const p = await professeur(req.params.pseudo);
  if (p.id === req.utilisateur.id) throw new ErreurApi(409, 'Vous ne pouvez pas vous abonner à vous-même');
  const courriels = req.body?.courriels ?? true;
  if (typeof courriels !== 'boolean') throw new ErreurApi(400, 'courriels : vrai ou faux');
  await requete(
    `INSERT INTO abonnement (abonne_id, professeur_id, courriels) VALUES ($1, $2, $3)
     ON CONFLICT (abonne_id, professeur_id) DO UPDATE SET courriels = EXCLUDED.courriels`,
    [req.utilisateur.id, p.id, courriels]
  );
  res.status(201).json({ abonne: true, courriels, abonnes: await nombreAbonnes(p.id) });
});

routesProfils.delete('/profs/:pseudo/abonnement', exigerConnexion, async (req, res) => {
  const p = await professeur(req.params.pseudo);
  await requete('DELETE FROM abonnement WHERE abonne_id = $1 AND professeur_id = $2', [req.utilisateur.id, p.id]);
  res.json({ abonne: false, courriels: false, abonnes: await nombreAbonnes(p.id) });
});

// Ses abonnements, et le fil : les derniers quiz publiés par ses professeurs
routesProfils.get('/mes-abonnements', exigerConnexion, async (req, res) => {
  const [{ rows: profs }, { rows: fil }] = await Promise.all([
    requete(
      `SELECT u.pseudo, u.avatar, u.matiere, a.courriels, a.cree_le, u.profil_public AND u.actif AS visible
       FROM abonnement a JOIN utilisateur u ON u.id = a.professeur_id
       WHERE a.abonne_id = $1 ORDER BY u.pseudo`,
      [req.utilisateur.id]
    ),
    // Le fil : les derniers quiz ET cours publiés par ses professeurs, mélangés par date
    requete(
      `SELECT * FROM (
         SELECT 'QUIZ' AS type, q.id, q.titre, q.niveau, q.publie_le, u.pseudo AS createur, COALESCE(c.nom, 'Sans catégorie') AS categorie,
                (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS nombre_questions
         FROM abonnement a JOIN utilisateur u ON u.id = a.professeur_id
         JOIN quiz q ON q.createur_id = u.id LEFT JOIN categorie c ON c.id = q.categorie_id
         WHERE a.abonne_id = $1 AND ${QUIZ_PUBLIC} AND u.actif AND u.profil_public
         UNION ALL
         SELECT 'COURS', co.id, co.titre, co.niveau, co.publie_le, u.pseudo, co.module, NULL
         FROM abonnement a JOIN utilisateur u ON u.id = a.professeur_id
         JOIN cours co ON co.professeur_id = u.id
         WHERE a.abonne_id = $1 AND co.publie AND NOT co.masque AND u.actif AND u.profil_public
       ) f ORDER BY publie_le DESC LIMIT 30`,
      [req.utilisateur.id]
    ),
  ]);
  res.json({ profs, fil });
});

// Recevoir ou non un e-mail à chaque nouveau quiz de ce professeur
routesProfils.patch('/mes-abonnements/:pseudo', exigerConnexion, async (req, res) => {
  if (typeof req.body?.courriels !== 'boolean') throw new ErreurApi(400, 'courriels : vrai ou faux');
  if (!PSEUDO.test(req.params.pseudo)) throw new ErreurApi(404, 'Abonnement introuvable');
  const { rowCount } = await requete(
    `UPDATE abonnement a SET courriels = $3 FROM utilisateur u
     WHERE u.id = a.professeur_id AND a.abonne_id = $1 AND lower(u.pseudo) = lower($2)`,
    [req.utilisateur.id, req.params.pseudo, req.body.courriels]
  );
  if (rowCount === 0) throw new ErreurApi(404, 'Abonnement introuvable');
  res.json({ courriels: req.body.courriels });
});

// ---------- Recommandations écrites ----------
// 10 recommandations écrites ou modifiées par heure et par compte
const limiteRecommandations = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.utilisateur.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.sansLimites,
  message: { erreur: 'Trop de recommandations, réessayez dans une heure' },
});

// Écrire ou modifier sa recommandation (une par professeur)
routesProfils.put('/profs/:pseudo/recommandation', exigerConnexion, limiteRecommandations, async (req, res) => {
  const p = await professeur(req.params.pseudo);
  if (p.id === req.utilisateur.id) throw new ErreurApi(409, 'Vous ne pouvez pas vous recommander vous-même');
  const t = texte(req.body?.texte, 500, 'Recommandation') ?? '';
  if (t.length < 10) throw new ErreurApi(400, 'Recommandation : 10 caractères au moins');
  await requete(
    `INSERT INTO recommandation (professeur_id, auteur_id, texte) VALUES ($1, $2, $3)
     ON CONFLICT (professeur_id, auteur_id) DO UPDATE SET texte = EXCLUDED.texte, modifie_le = now()`,
    [p.id, req.utilisateur.id, t]
  );
  res.json({ texte: t });
});

routesProfils.delete('/profs/:pseudo/recommandation', exigerConnexion, async (req, res) => {
  const p = await professeur(req.params.pseudo);
  await requete('DELETE FROM recommandation WHERE professeur_id = $1 AND auteur_id = $2', [p.id, req.utilisateur.id]);
  res.status(204).end();
});

// L'administration supprime n'importe quelle recommandation (modération)
routesProfils.delete('/admin/recommandations/:id', exigerRole('ADMIN'), async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Recommandation introuvable');
  const { rowCount } = await requete('DELETE FROM recommandation WHERE id = $1', [req.params.id]);
  if (rowCount === 0) throw new ErreurApi(404, 'Recommandation introuvable');
  res.status(204).end();
});

// ---------- Le professeur : son profil public ----------
const prof = Router();
prof.use(exigerRole('CREATEUR', 'ADMIN'));

const COLONNES_PROFIL = `pseudo, bio, matiere, etablissement, contact_courriel, contact_whatsapp, contact_lien, profil_public,
  (SELECT count(*)::int FROM abonnement WHERE professeur_id = utilisateur.id) AS abonnes`;

prof.get('/profil', async (req, res) => {
  const { rows: [p] } = await requete(`SELECT ${COLONNES_PROFIL} FROM utilisateur WHERE id = $1`, [req.utilisateur.id]);
  res.json(p);
});

prof.put('/profil', async (req, res) => {
  const c = req.body ?? {};
  const bio = texte(c.bio, 500, 'Bio');
  const matiere = texte(c.matiere, 100, 'Matière');
  const etablissement = texte(c.etablissement, 150, 'Établissement');
  const courriel = texte(c.contactCourriel, 255, 'E-mail de contact')?.toLowerCase() ?? null;
  if (courriel && !COURRIEL.test(courriel)) throw new ErreurApi(400, 'E-mail de contact : adresse invalide');
  const whatsapp = texte(c.contactWhatsapp, 20, 'WhatsApp')?.replace(/[\s.-]/g, '') ?? null;
  if (whatsapp && !WHATSAPP.test(whatsapp)) throw new ErreurApi(400, 'WhatsApp : le numéro avec l\'indicatif, par exemple +212600000000');
  const lien = texte(c.contactLien, 500, 'Lien');
  if (lien && !LIEN.test(lien)) throw new ErreurApi(400, 'Lien : une adresse qui commence par https://');
  const profilPublic = c.profilPublic ?? true;
  if (typeof profilPublic !== 'boolean') throw new ErreurApi(400, 'Profil public : vrai ou faux');
  const { rows: [p] } = await requete(
    `UPDATE utilisateur SET bio = $2, matiere = $3, etablissement = $4, contact_courriel = $5,
            contact_whatsapp = $6, contact_lien = $7, profil_public = $8
     WHERE id = $1 RETURNING ${COLONNES_PROFIL}`,
    [req.utilisateur.id, bio, matiere, etablissement, courriel, whatsapp, lien, profilPublic]
  );
  res.json(p);
});

// Le professeur masque (ou remet) une recommandation de sa page
prof.patch('/recommandations/:id', async (req, res) => {
  if (!UUID.test(req.params.id)) throw new ErreurApi(404, 'Recommandation introuvable');
  if (typeof req.body?.masque !== 'boolean') throw new ErreurApi(400, 'masque : vrai ou faux');
  const { rows: [r] } = await requete(
    'UPDATE recommandation SET masque = $3 WHERE id = $1 AND professeur_id = $2 RETURNING id, masque',
    [req.params.id, req.utilisateur.id, req.body.masque]
  );
  if (!r) throw new ErreurApi(404, 'Recommandation introuvable');
  res.json(r);
});

routesProfils.use('/createur', prof);

// ---------- Prévenir les abonnés d'un nouveau quiz publié ----------
// Appelé après la publication, sans être attendu : un e-mail raté ne bloque jamais la publication.
export async function prevenirAbonnes(quizId) {
  const { rows: [quiz] } = await requete(
    `SELECT q.id, q.titre, u.pseudo, u.id AS professeur_id FROM quiz q JOIN utilisateur u ON u.id = q.createur_id
     WHERE q.id = $1 AND ${QUIZ_PUBLIC} AND u.actif AND u.profil_public`,
    [quizId]
  );
  if (!quiz) return 0;
  const { rows: abonnes } = await requete(
    `SELECT u.id, u.email, u.langue FROM abonnement a JOIN utilisateur u ON u.id = a.abonne_id
     WHERE a.professeur_id = $1 AND a.courriels AND u.actif ORDER BY a.cree_le LIMIT ${COURRIELS_MAX}`,
    [quiz.professeur_id]
  );
  notifier(abonnes.map((a) => a.id), 'ABONNEMENT', {
    titre: 'Nouveau quiz de {pseudo}', texte: '{titre}', lien: `/quiz/${quiz.id}`, valeurs: { pseudo: quiz.pseudo, titre: quiz.titre },
  });
  for (const { email, langue } of abonnes) {
    await envoyerCourriel({
      a: email,
      langue,
      sujet: 'Nouveau quiz de {pseudo} : {titre}',
      texte: 'Bonjour,\n\n{pseudo} vient de publier un nouveau quiz : « {titre} ».\n\nPour y jouer : {urlSite}/quiz/{id}\n\nVous recevez cet e-mail parce que vous suivez {pseudo}. Pour ne plus en recevoir : {urlSite}/profil/abonnements',
      valeurs: { pseudo: quiz.pseudo, titre: quiz.titre, urlSite: config.urlSite, id: quiz.id },
    });
  }
  return abonnes.length;
}
