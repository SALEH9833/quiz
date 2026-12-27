// Les aperçus de liens et l'indexation (BF-P30, BF-P35). Les robots (WhatsApp, Facebook, Google…) lisent d'abord
// les balises de la page HTML. Le serveur réécrit donc index.html avant de l'envoyer, pour chaque adresse :
// - titre, description, image et adresse canonique de la page (quiz, cours, professeur, pages du site) ;
// - la langue (?langue=en ou ar) et les versions dans les autres langues (hreflang) ;
// - les données structurées (JSON-LD) d'un quiz, d'un cours, d'un professeur et du site ;
// - « noindex » pour les espaces privés et les pages de jeu, qui n'ont rien à faire dans un moteur de recherche.
// Seul ce qui est déjà public est montré : quiz publié et public, cours publié et non masqué, profil public.
import { requete } from './db.js';
import { URL_IMAGE } from './fonctionnalites/images/images.js';
import { t, LANGUES } from './langue.js';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PSEUDO = /^[A-Za-z0-9_]{3,30}$/;

// Les caractères qui ont un sens en HTML : un titre « <script> » reste du texte
export function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Du JSON dans une balise <script> : « < » échappé, aucun texte ne peut fermer la balise
const jsonSur = (objet) => JSON.stringify(objet).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// Une description propre : une seule ligne, 200 caractères au plus
function resumer(texte, secours) {
  const propre = String(texte ?? '').replace(/\s+/g, ' ').trim();
  if (!propre) return secours;
  return propre.length > 200 ? `${propre.slice(0, 197).trimEnd()}…` : propre;
}

const NIVEAUX = { FACILE: 'facile', MOYEN: 'moyen', DIFFICILE: 'difficile' };

// Les pages du site : leur titre et leur description pour les moteurs de recherche
const PAGES = {
  '/cours': { titre: 'Les cours', description: 'Des cours de programmation, web, mathématiques et cybersécurité écrits par des professeurs, chapitre par chapitre, avec des tests et des quiz pour s’entraîner.' },
  '/classement': { titre: 'Classements', description: 'Les meilleurs scores de chaque quiz et le classement général des joueurs.' },
  '/annonces': { titre: 'Annonces', description: 'Les nouveautés du site, les événements et les informations importantes.' },
  '/a-propos': { titre: 'À propos', description: 'Qui est derrière le site, comment il est construit, et comment nous contacter.' },
  '/devenir-professeur': { titre: 'Compte professeur', description: 'Créez vos quiz et vos cours, faites des examens surveillés et des sessions en direct avec votre classe.' },
  '/rejoindre': { titre: 'Rejoindre une session', description: 'Entrez le code à 6 chiffres donné par votre professeur : pas besoin de compte.' },
  '/surveillance-des-examens': { titre: 'Surveillance des examens', description: 'Ce que la surveillance des examens détecte, ce qu’elle ne peut pas détecter, et des conseils pour les professeurs et les élèves.' },
  '/confidentialite': { titre: 'Politique de confidentialité', description: 'Les données enregistrées, les cookies, les services utilisés et vos droits.' },
  '/conditions': { titre: 'Conditions d’utilisation', description: 'Les règles d’utilisation du site.' },
  '/connexion': { titre: 'Connexion', description: 'Connectez-vous à votre compte.', robots: 'noindex' },
  '/inscription': { titre: 'Créer un compte', description: 'Créez votre compte gratuit pour garder vos scores et entrer au classement.' },
};

// Les adresses privées ou sans intérêt pour un moteur de recherche
const PRIVEES = /^\/(createur|admin|profil|compte|partie|examen|partage|reinitialiser|activer|bienvenue|invitation|classe|mot-de-passe-oublie)(\/|$)/;

// L'aperçu d'une adresse du site : null pour l'accueil (et une page inconnue)
export async function apercuPage(chemin, langue = 'fr') {
  const propre = String(chemin).split('?')[0];
  if (PRIVEES.test(propre)) return { robots: 'noindex' };
  if (PAGES[propre]) {
    const p = PAGES[propre];
    return { titre: t(langue, p.titre), description: t(langue, p.description), chemin: propre, type: 'website', robots: p.robots };
  }
  const [, section, cle, reste] = propre.split('/');
  if (reste !== undefined && reste !== '') return null;

  if ((section === 'quiz' || section === 'jouer') && ID.test(cle ?? '')) {
    const { rows: [q] } = await requete(
      `SELECT q.titre, q.description, q.niveau, q.image, q.publie_le, c.nom AS categorie, u.pseudo,
              (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS questions
       FROM quiz q JOIN categorie c ON c.id = q.categorie_id JOIN utilisateur u ON u.id = q.createur_id
       WHERE q.id = $1 AND q.statut = 'PUBLIE' AND q.mode = 'PUBLIC' AND u.actif`, [cle]);
    if (!q) return null;
    const details = [t(langue, q.categorie), t(langue, NIVEAUX[q.niveau]), `${q.questions} ${t(langue, q.questions > 1 ? 'questions' : 'question')}`, t(langue, 'par {pseudo}', { pseudo: q.pseudo })]
      .filter(Boolean).join(' · ');
    return {
      titre: t(langue, '{titre} : quiz', { titre: q.titre }),
      description: resumer(q.description ? `${q.description} (${details})` : null, t(langue, 'Un quiz {details}. Jouez gratuitement.', { details })),
      image: q.image, chemin: `/quiz/${cle}`, type: 'article',
      robots: section === 'jouer' ? 'noindex' : undefined,
      jsonld: {
        '@context': 'https://schema.org', '@type': 'Quiz', name: q.titre, description: q.description || undefined,
        educationalLevel: NIVEAUX[q.niveau], about: q.categorie, inLanguage: 'fr', isAccessibleForFree: true,
        author: { '@type': 'Person', name: q.pseudo }, datePublished: q.publie_le ? new Date(q.publie_le).toISOString() : undefined,
      },
    };
  }

  if (section === 'cours' && ID.test(cle ?? '')) {
    const { rows: [c] } = await requete(
      `SELECT c.titre, c.resume, c.image, c.module, c.niveau, c.publie_le, u.pseudo
       FROM cours c JOIN utilisateur u ON u.id = c.professeur_id
       WHERE c.id = $1 AND c.publie AND NOT c.masque AND u.actif`, [cle]);
    if (!c) return null;
    return {
      titre: t(langue, '{titre} : cours', { titre: c.titre }),
      description: resumer(c.resume, t(langue, 'Un cours de {module} par {pseudo}, avec des tests à chaque partie.', { module: c.module, pseudo: c.pseudo })),
      image: c.image, chemin: `/cours/${cle}`, type: 'article',
      jsonld: {
        '@context': 'https://schema.org', '@type': 'Course', name: c.titre, description: c.resume || c.titre,
        educationalLevel: NIVEAUX[c.niveau], about: c.module, inLanguage: 'fr', isAccessibleForFree: true,
        provider: { '@type': 'Organization', name: 'Quiz' }, author: { '@type': 'Person', name: c.pseudo },
        datePublished: c.publie_le ? new Date(c.publie_le).toISOString() : undefined,
      },
    };
  }

  if (section === 'prof' && PSEUDO.test(cle ?? '')) {
    const { rows: [p] } = await requete(
      `SELECT u.pseudo, u.bio, u.matiere, u.avatar, u.etablissement FROM utilisateur u
       WHERE lower(u.pseudo) = lower($1) AND u.actif AND u.role IN ('CREATEUR', 'ADMIN') AND u.profil_public`, [cle]);
    if (!p) return null;
    return {
      titre: p.matiere ? t(langue, '{pseudo}, professeur de {matiere}', { pseudo: p.pseudo, matiere: p.matiere }) : t(langue, '{pseudo}, professeur', { pseudo: p.pseudo }),
      description: resumer(p.bio, t(langue, 'Les quiz et les cours de {pseudo}.', { pseudo: p.pseudo })),
      image: p.avatar, chemin: `/prof/${p.pseudo}`, type: 'profile',
      jsonld: {
        '@context': 'https://schema.org', '@type': 'ProfilePage',
        mainEntity: { '@type': 'Person', name: p.pseudo, jobTitle: p.matiere ? `Professeur de ${p.matiere}` : 'Professeur', description: p.bio || undefined,
          worksFor: p.etablissement ? { '@type': 'Organization', name: p.etablissement } : undefined },
      },
    };
  }

  return null;
}

// Remplace le contenu d'une balise déjà présente dans index.html (rien n'est ajouté si elle manque)
function remplacer(html, motif, valeur) {
  return html.replace(motif, (balise) => balise.replace(/content="[^"]*"|href="[^"]*"/, (attr) =>
    `${attr.startsWith('href') ? 'href' : 'content'}="${echapper(valeur)}"`));
}

const avecLangue = (url, langue) => (langue === 'fr' ? url : `${url}${url.includes('?') ? '&' : '?'}langue=${langue}`);

// index.html pour cette adresse, dans cette langue. L'adresse du site est celle du lien canonique de index.html.
export function injecter(html, apercu, { chemin = '/', langue = 'fr' } = {}) {
  const site = (html.match(/<link rel="canonical" href="(https?:\/\/[^"/]+)/) ?? [])[1];
  if (!site) return html;
  let page = html;
  if (langue !== 'fr') page = page.replace('<html lang="fr">', `<html lang="${langue}" dir="${langue === 'ar' ? 'rtl' : 'ltr'}">`);

  const balisesEnPlus = [];
  if (apercu?.robots) balisesEnPlus.push(`<meta name="robots" content="${echapper(apercu.robots)}" />`);
  const publique = !apercu?.robots;
  const propre = apercu?.chemin ?? (String(chemin).split('?')[0] || '/');
  const url = site + propre;

  if (apercu?.titre) {
    // Seules les images du site (ou en https) sont reprises ; sinon l'image de partage générale reste
    const image = typeof apercu.image === 'string' && URL_IMAGE.test(apercu.image) ? site + apercu.image
      : typeof apercu.image === 'string' && /^https:\/\/[^\s"<>]+$/.test(apercu.image) ? apercu.image : null;
    page = page.replace(/<title>[^<]*<\/title>/, `<title>${echapper(`${apercu.titre} | Quiz`)}</title>`);
    const balises = [
      [/<meta name="description"[^>]*>/, apercu.description],
      [/<meta property="og:type"[^>]*>/, apercu.type],
      [/<meta property="og:title"[^>]*>/, apercu.titre],
      [/<meta property="og:description"[^>]*>/, apercu.description],
      [/<meta name="twitter:title"[^>]*>/, apercu.titre],
      [/<meta name="twitter:description"[^>]*>/, apercu.description],
    ];
    if (image) {
      balises.push([/<meta property="og:image"[^>]*>/, image], [/<meta name="twitter:image"[^>]*>/, image]);
      // Taille inconnue pour une image de professeur : on retire largeur, hauteur et texte de l'image générale
      page = page.replace(/\s*<meta property="og:image:(?:width|height|alt)"[^>]*>/g, '');
    }
    for (const [motif, valeur] of balises) page = remplacer(page, motif, valeur);
  }
  if (publique) {
    // L'adresse canonique est celle de la page dans sa langue ; les autres langues sont annoncées (hreflang)
    page = remplacer(page, /<meta property="og:url"[^>]*>/, avecLangue(url, langue));
    page = remplacer(page, /<link rel="canonical"[^>]*>/, avecLangue(url, langue));
    page = remplacer(page, /<meta property="og:locale"[^>]*>/, { fr: 'fr_FR', en: 'en_GB', ar: 'ar_MA' }[langue]);
    for (const l of LANGUES) balisesEnPlus.push(`<link rel="alternate" hreflang="${l}" href="${echapper(avecLangue(url, l))}" />`);
    balisesEnPlus.push(`<link rel="alternate" hreflang="x-default" href="${echapper(url)}" />`);
    const jsonld = apercu?.jsonld ?? (propre === '/' ? {
      '@context': 'https://schema.org', '@type': 'WebSite', name: 'Quiz', url: `${site}/`, inLanguage: ['fr', 'en', 'ar'],
      publisher: { '@type': 'Organization', name: 'YümmaDev', logo: `${site}/icones/icone-512.png` },
    } : null);
    if (jsonld) balisesEnPlus.push(`<script type="application/ld+json">${jsonSur({ ...jsonld, url: jsonld.url ?? url })}</script>`);
  }
  return balisesEnPlus.length ? page.replace('</head>', `    ${balisesEnPlus.join('\n    ')}\n  </head>`) : page;
}

// ---------- Plan du site (sitemap.xml) ----------

const PAGES_DU_PLAN = ['/', '/cours', '/classement', '/annonces', '/devenir-professeur', '/rejoindre', '/a-propos', '/surveillance-des-examens', '/confidentialite', '/conditions'];
const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

// Toutes les pages publiques, avec leurs versions anglaise et arabe (au plus 45 000 adresses)
export async function planDuSite(site) {
  const [quiz, cours, profs] = await Promise.all([
    requete(`SELECT q.id, coalesce(q.publie_le, q.cree_le) AS modifie FROM quiz q JOIN utilisateur u ON u.id = q.createur_id
             WHERE q.statut = 'PUBLIE' AND q.mode = 'PUBLIC' AND u.actif ORDER BY q.publie_le DESC NULLS LAST LIMIT 15000`),
    requete(`SELECT c.id, coalesce(c.modifie_le, c.publie_le) AS modifie FROM cours c JOIN utilisateur u ON u.id = c.professeur_id
             WHERE c.publie AND NOT c.masque AND u.actif ORDER BY c.publie_le DESC NULLS LAST LIMIT 15000`),
    requete(`SELECT u.pseudo FROM utilisateur u WHERE u.actif AND u.role IN ('CREATEUR', 'ADMIN') AND u.profil_public LIMIT 15000`),
  ]);
  const entrees = [
    ...PAGES_DU_PLAN.map((p) => ({ chemin: p })),
    ...quiz.rows.map((q) => ({ chemin: `/quiz/${q.id}`, modifie: q.modifie })),
    ...cours.rows.map((c) => ({ chemin: `/cours/${c.id}`, modifie: c.modifie })),
    ...profs.rows.map((p) => ({ chemin: `/prof/${p.pseudo}` })),
  ];
  const lignes = entrees.map(({ chemin, modifie }) => {
    const url = site + chemin;
    const autres = LANGUES.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${xml(avecLangue(url, l))}"/>`).join('');
    const date = modifie ? `<lastmod>${new Date(modifie).toISOString().slice(0, 10)}</lastmod>` : '';
    return `  <url><loc>${xml(url)}</loc>${date}${autres}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${lignes.join('\n')}\n</urlset>\n`;
}
