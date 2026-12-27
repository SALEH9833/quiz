// Les aperçus de liens partagés (BF-P30, RG-66) : un lien vers un quiz, un cours ou un professeur montre son titre
// sur WhatsApp ou Facebook ; un contenu privé ne montre rien d'autre que l'aperçu général
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions, requete, UUID_INCONNU } from './aide/api.js';
import { apercuPage, injecter, echapper, planDuSite } from '../src/partage.js';

const INDEX = readFileSync(new URL('../../client/index.html', import.meta.url), 'utf8');
let prof;
let compte;
let quiz;
let brouillon;

before(async () => {
  await viderBase();
  ({ agent: prof, utilisateur: compte } = await creerCompte('CREATEUR'));
  quiz = await creerQuizPublie(prof, null, { titre: 'Les réseaux <b>&</b> "DNS"', description: 'Adresses IP, DNS et routage.' });
  brouillon = await creerBrouillon(prof, { titre: 'Pas encore publié' });
});
after(fermerConnexions);

it('index.html a une image de partage et les balises pour les grands aperçus', () => {
  assert.match(INDEX, /<meta property="og:image" content="https:\/\/[^"]+\/images\/partage\.png"/);
  assert.match(INDEX, /<meta name="twitter:card" content="summary_large_image"/);
});

it('un quiz publié : son titre, sa description et son adresse, échappés', async () => {
  const apercu = await apercuPage(`/quiz/${quiz.id}`);
  assert.equal(apercu.titre, 'Les réseaux <b>&</b> "DNS" : quiz');
  assert.match(apercu.description, /^Adresses IP, DNS et routage\. \(.+facile · \d+ questions · par createur_\d+\)$/);
  const page = injecter(INDEX, apercu);
  assert.match(page, /<title>Les réseaux &lt;b&gt;&amp;&lt;\/b&gt; &quot;DNS&quot; : quiz \| Quiz<\/title>/);
  assert.match(page, new RegExp(`<meta property="og:url" content="https://quiz\\.salehmahamatsaleh\\.com/quiz/${quiz.id}"`));
  assert.match(page, new RegExp(`<link rel="canonical" href="https://quiz\\.salehmahamatsaleh\\.com/quiz/${quiz.id}"`));
  assert.match(page, /<meta property="og:title" content="Les réseaux &lt;b&gt;/);
  assert.doesNotMatch(page, /<b>&<\/b>/);
  // Pas d'image propre : l'image générale reste
  assert.match(page, /og:image" content="https:\/\/quiz\.salehmahamatsaleh\.com\/images\/partage\.png"/);
  // /jouer/… pointe vers la fiche du quiz
  assert.equal((await apercuPage(`/jouer/${quiz.id}`)).chemin, `/quiz/${quiz.id}`);
});

it('rien pour un brouillon, un quiz privé, un identifiant inconnu ou invalide', async () => {
  assert.equal(await apercuPage(`/quiz/${brouillon.id}`), null);
  await requete(`UPDATE quiz SET mode = 'PRIVE' WHERE id = $1`, [quiz.id]);
  assert.equal(await apercuPage(`/quiz/${quiz.id}`), null);
  await requete(`UPDATE quiz SET mode = 'PUBLIC' WHERE id = $1`, [quiz.id]);
  assert.equal(await apercuPage(`/quiz/${UUID_INCONNU}`), null);
  assert.equal(await apercuPage("/quiz/1' OR '1'='1"), null);
  assert.equal(await apercuPage(`/quiz/${quiz.id}/resultats`), null);
  assert.equal(await apercuPage('/'), null);
  // L'accueil : ses versions dans les autres langues et les données du site
  const accueil = injecter(INDEX, null, { chemin: '/' });
  assert.match(accueil, /hreflang="en" href="https:\/\/quiz\.salehmahamatsaleh\.com\/\?langue=en"/);
  assert.match(accueil, /"@type":"WebSite"/);
});

it('un cours publié montre son titre et son image ; masqué, plus rien', async () => {
  const image = '/api/v1/images/01a25838-0000-7000-8000-0000000000aa';
  const { rows: [c] } = await requete(
    `INSERT INTO cours (professeur_id, titre, resume, module, contenu, image, publie, publie_le)
     VALUES ($1, 'Python pas à pas', 'Variables, boucles et fonctions.', 'Python', 'Texte', $2, true, now()) RETURNING id`, [compte.id, image]);
  const page = injecter(INDEX, await apercuPage(`/cours/${c.id}`));
  assert.match(page, /<meta property="og:title" content="Python pas à pas : cours"/);
  assert.match(page, /<meta name="description" content="Variables, boucles et fonctions\."/);
  assert.match(page, new RegExp(`og:image" content="https://quiz\\.salehmahamatsaleh\\.com${image}"`));
  assert.doesNotMatch(page, /og:image:width/);
  await requete('UPDATE cours SET masque = true WHERE id = $1', [c.id]);
  assert.equal(await apercuPage(`/cours/${c.id}`), null);
});

it('un professeur au profil public, et pas un compte de joueur', async () => {
  await requete('UPDATE utilisateur SET profil_public = true, matiere = $2 WHERE id = $1', [compte.id, 'Informatique']);
  const apercu = await apercuPage(`/prof/${compte.pseudo.toUpperCase()}`);
  assert.equal(apercu.titre, `${compte.pseudo}, professeur de Informatique`);
  assert.equal(apercu.chemin, `/prof/${compte.pseudo}`);
  const { utilisateur: joueur } = await creerCompte('JOUEUR');
  assert.equal(await apercuPage(`/prof/${joueur.pseudo}`), null);
  assert.equal(await apercuPage('/prof/<script>'), null);
});

it('une image extérieure non sûre est ignorée', () => {
  const page = injecter(INDEX, { titre: 'T', description: 'D', chemin: '/cours/x', type: 'article', image: 'javascript:alert(1)' });
  assert.match(page, /og:image" content="https:\/\/quiz\.salehmahamatsaleh\.com\/images\/partage\.png"/);
  assert.equal(echapper(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
});

// ---------- Indexation (BF-P35) ----------

it('une page dans une autre langue : lang, dir, canonique et titre traduits', async () => {
  const page = injecter(INDEX, await apercuPage(`/quiz/${quiz.id}`, 'ar'), { chemin: `/quiz/${quiz.id}`, langue: 'ar' });
  assert.match(page, /<html lang="ar" dir="rtl">/);
  assert.match(page, new RegExp(`<link rel="canonical" href="https://quiz\\.salehmahamatsaleh\\.com/quiz/${quiz.id}\\?langue=ar"`));
  assert.match(page, /<meta property="og:locale" content="ar_MA"/);
  assert.match(page, /: اختبار \| Quiz<\/title>/);
  assert.match(page, /hreflang="x-default"/);
});

it('les données structurées d’un quiz, sans balise qui ferme le script', async () => {
  const page = injecter(INDEX, await apercuPage(`/quiz/${quiz.id}`), { chemin: `/quiz/${quiz.id}` });
  const [, json] = page.match(/<script type="application\/ld\+json">([^<]*)<\/script>/);
  const donnees = JSON.parse(json);
  assert.equal(donnees['@type'], 'Quiz');
  assert.equal(donnees.name, 'Les réseaux <b>&</b> "DNS"');
  assert.doesNotMatch(json, /<\/?b>/);
});

it('les espaces privés et les pages de jeu ne sont pas indexés', async () => {
  for (const chemin of ['/createur', '/admin/utilisateurs', '/profil', '/partie/x', '/connexion', `/jouer/${quiz.id}`]) {
    const page = injecter(INDEX, await apercuPage(chemin), { chemin });
    assert.match(page, /<meta name="robots" content="noindex"/, chemin);
    assert.doesNotMatch(page, /hreflang/, chemin);
  }
  const cours = injecter(INDEX, await apercuPage('/cours'), { chemin: '/cours' });
  assert.match(cours, /<title>Les cours \| Quiz<\/title>/);
  assert.doesNotMatch(cours, /noindex/);
});

it('le plan du site : pages publiques, quiz publiés, avec les autres langues ; pas de brouillon', async () => {
  const plan = await planDuSite('https://quiz.salehmahamatsaleh.com');
  assert.match(plan, /<loc>https:\/\/quiz\.salehmahamatsaleh\.com\/cours<\/loc>/);
  assert.match(plan, new RegExp(`<loc>https://quiz\\.salehmahamatsaleh\\.com/quiz/${quiz.id}</loc>`));
  assert.doesNotMatch(plan, new RegExp(brouillon.id));
  assert.match(plan, /hreflang="ar" href="https:\/\/quiz\.salehmahamatsaleh\.com\/cours\?langue=ar"/);
});
