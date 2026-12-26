// Les aperçus de liens partagés (BF-P30, RG-66) : un lien vers un quiz, un cours ou un professeur montre son titre
// sur WhatsApp ou Facebook ; un contenu privé ne montre rien d'autre que l'aperçu général
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions, requete, UUID_INCONNU } from './aide/api.js';
import { apercuPage, injecter, echapper } from '../src/partage.js';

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
  assert.equal(injecter(INDEX, null), INDEX);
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
