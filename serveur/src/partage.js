// Les aperçus de liens (WhatsApp, Facebook, LinkedIn, X…). Ces robots ne lancent pas React : ils lisent seulement
// les balises <meta> de la page HTML. Pour qu'un lien vers un quiz, un cours ou un professeur affiche SON titre
// (et pas celui de l'accueil), le serveur réécrit ces balises dans index.html avant de l'envoyer.
// Seul ce qui est déjà public est montré : quiz publié et public, cours publié et non masqué, profil public.
import { requete } from './db.js';
import { URL_IMAGE } from './fonctionnalites/images/images.js';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PSEUDO = /^[A-Za-z0-9_]{3,30}$/;

// Les caractères qui ont un sens en HTML : un titre « <script> » reste du texte
export function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Une description propre : une seule ligne, 200 caractères au plus
function resumer(texte, secours) {
  const propre = String(texte ?? '').replace(/\s+/g, ' ').trim();
  if (!propre) return secours;
  return propre.length > 200 ? `${propre.slice(0, 197).trimEnd()}…` : propre;
}

const NIVEAUX = { FACILE: 'facile', MOYEN: 'moyen', DIFFICILE: 'difficile' };

// L'aperçu d'une adresse du site, ou null (accueil, page inconnue, contenu privé : on garde l'aperçu général)
export async function apercuPage(chemin) {
  const [, section, cle, reste] = String(chemin).split('?')[0].split('/');
  if (reste !== undefined && reste !== '') return null;

  if ((section === 'quiz' || section === 'jouer') && ID.test(cle ?? '')) {
    const { rows: [q] } = await requete(
      `SELECT q.titre, q.description, q.niveau, q.image, c.nom AS categorie, u.pseudo,
              (SELECT count(*)::int FROM question WHERE quiz_id = q.id) AS questions
       FROM quiz q JOIN categorie c ON c.id = q.categorie_id JOIN utilisateur u ON u.id = q.createur_id
       WHERE q.id = $1 AND q.statut = 'PUBLIE' AND q.mode = 'PUBLIC' AND u.actif`, [cle]);
    if (!q) return null;
    const details = [q.categorie, NIVEAUX[q.niveau], `${q.questions} question${q.questions > 1 ? 's' : ''}`, `par ${q.pseudo}`]
      .filter(Boolean).join(' · ');
    return {
      titre: `${q.titre} : quiz`,
      description: resumer(q.description ? `${q.description} (${details})` : null, `Un quiz ${details}. Jouez gratuitement.`),
      image: q.image, chemin: `/quiz/${cle}`, type: 'article',
    };
  }

  if (section === 'cours' && ID.test(cle ?? '')) {
    const { rows: [c] } = await requete(
      `SELECT c.titre, c.resume, c.image, c.module, u.pseudo
       FROM cours c JOIN utilisateur u ON u.id = c.professeur_id
       WHERE c.id = $1 AND c.publie AND NOT c.masque AND u.actif`, [cle]);
    if (!c) return null;
    return {
      titre: `${c.titre} : cours`,
      description: resumer(c.resume, `Un cours${c.module ? ` de ${c.module}` : ''} par ${c.pseudo}, avec des tests à chaque partie.`),
      image: c.image, chemin: `/cours/${cle}`, type: 'article',
    };
  }

  if (section === 'prof' && PSEUDO.test(cle ?? '')) {
    const { rows: [p] } = await requete(
      `SELECT u.pseudo, u.bio, u.matiere, u.avatar FROM utilisateur u
       WHERE lower(u.pseudo) = lower($1) AND u.actif AND u.role IN ('CREATEUR', 'ADMIN') AND u.profil_public`, [cle]);
    if (!p) return null;
    return {
      titre: `${p.pseudo}${p.matiere ? `, professeur de ${p.matiere}` : ', professeur'}`,
      description: resumer(p.bio, `Les quiz et les cours de ${p.pseudo}.`),
      image: p.avatar, chemin: `/prof/${p.pseudo}`, type: 'profile',
    };
  }

  return null;
}

// Remplace le contenu d'une balise déjà présente dans index.html (rien n'est ajouté si elle manque)
function remplacer(html, motif, valeur) {
  return html.replace(motif, (balise) => balise.replace(/content="[^"]*"|href="[^"]*"/, (attr) =>
    `${attr.startsWith('href') ? 'href' : 'content'}="${echapper(valeur)}"`));
}

// index.html avec les balises de cet aperçu. L'adresse du site est celle du lien canonique de index.html.
export function injecter(html, apercu) {
  if (!apercu) return html;
  const site = (html.match(/<link rel="canonical" href="(https?:\/\/[^"/]+)/) ?? [])[1];
  if (!site) return html;
  const url = site + apercu.chemin;
  // Seules les images du site (ou en https) sont reprises ; sinon l'image de partage générale reste
  const image = typeof apercu.image === 'string' && URL_IMAGE.test(apercu.image) ? site + apercu.image
    : typeof apercu.image === 'string' && /^https:\/\/[^\s"<>]+$/.test(apercu.image) ? apercu.image : null;
  const titre = `${apercu.titre} | Quiz`;

  let page = html.replace(/<title>[^<]*<\/title>/, `<title>${echapper(titre)}</title>`);
  const balises = [
    [/<meta name="description"[^>]*>/, apercu.description],
    [/<meta property="og:type"[^>]*>/, apercu.type],
    [/<meta property="og:title"[^>]*>/, apercu.titre],
    [/<meta property="og:description"[^>]*>/, apercu.description],
    [/<meta property="og:url"[^>]*>/, url],
    [/<link rel="canonical"[^>]*>/, url],
    [/<meta name="twitter:title"[^>]*>/, apercu.titre],
    [/<meta name="twitter:description"[^>]*>/, apercu.description],
  ];
  if (image) {
    balises.push([/<meta property="og:image"[^>]*>/, image], [/<meta name="twitter:image"[^>]*>/, image]);
    // Taille inconnue pour une image de professeur : on retire largeur, hauteur et texte de l'image générale
    page = page.replace(/\s*<meta property="og:image:(?:width|height|alt)"[^>]*>/g, '');
  }
  for (const [motif, valeur] of balises) page = remplacer(page, motif, valeur);
  return page;
}
