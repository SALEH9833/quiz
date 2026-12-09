// Données de démonstration pour tester l'application à la main (npm run semer)
// Mot de passe commun à tous les comptes de démo :
export const MOT_DE_PASSE_DEMO = 'demo-quiz-2026';

export const COMPTES = [
  { pseudo: 'saleh_admin', email: 'admin@exemple.com', role: 'ADMIN' },
  { pseudo: 'prof_amine', email: 'createur@exemple.com', role: 'CREATEUR' },
  { pseudo: 'yasmine', email: 'yasmine@exemple.com', role: 'JOUEUR', niveau: 0.9 },
  { pseudo: 'karim_dev', email: 'karim@exemple.com', role: 'JOUEUR', niveau: 0.7 },
  { pseudo: 'lina', email: 'lina@exemple.com', role: 'JOUEUR', niveau: 0.5 },
  { pseudo: 'omar99', email: 'omar@exemple.com', role: 'JOUEUR', niveau: 0.35 },
  { pseudo: 'compte_suspendu', email: 'suspendu@exemple.com', role: 'JOUEUR', niveau: 0.8, desactive: true },
];

const q = (enonce, bonnes, fausses, explication, extra = {}) => ({
  type: bonnes.length > 1 ? 'QCM_MULTIPLE' : 'QCM_UNIQUE',
  enonce,
  explication,
  reponses: [...bonnes.map((texte) => ({ texte, estCorrecte: true })), ...fausses.map((texte) => ({ texte }))],
  ...extra,
});
const vf = (enonce, vrai, explication) => ({
  type: 'VRAI_FAUX',
  enonce,
  explication,
  reponses: [{ texte: 'Vrai', estCorrecte: vrai }, { texte: 'Faux', estCorrecte: !vrai }],
});

// statut voulu : PUBLIE (défaut), SOUMIS, REFUSE, BROUILLON, ARCHIVE
export const QUIZ = [
  {
    titre: 'Les bases de JavaScript', categorie: 'JavaScript', niveau: 'FACILE', tempsParQuestion: 20,
    description: 'Variables, types et tableaux : les fondations du langage.',
    questions: [
      q('Quel mot-clé déclare une constante ?', ['const'], ['var', 'let'], 'const crée une liaison qui ne peut pas être réassignée.'),
      q('Que affiche ce code ?', ['"object"'], ['"null"', '"undefined"'], 'Un bug historique : typeof null vaut "object".', { extraitCode: 'console.log(typeof null)' }),
      q('Lesquelles sont des méthodes de tableau ?', ['map', 'filter', 'reduce'], ['toFixed'], 'toFixed appartient aux nombres.'),
      vf('0.1 + 0.2 === 0.3', false, 'Les nombres à virgule ne sont pas exacts : 0.1 + 0.2 vaut 0.30000000000000004.'),
      q('Que vaut [] + [] ?', ['"" (chaîne vide)'], ['[]', '0'], 'Les deux tableaux sont convertis en chaînes vides, puis concaténés.'),
    ],
  },
  {
    titre: 'Promesses et async/await', categorie: 'JavaScript', niveau: 'DIFFICILE', tempsParQuestion: 30,
    description: 'Maîtriser l’asynchrone sans se perdre dans les callbacks.',
    questions: [
      q('Dans quel ordre s’affichent les lettres ?', ['A, C, B'], ['A, B, C', 'B, A, C'], 'Le callback de setTimeout passe après le code synchrone.', { extraitCode: "console.log('A')\nsetTimeout(() => console.log('B'), 0)\nconsole.log('C')" }),
      q('Que renvoie toujours une fonction async ?', ['Une promesse'], ['La valeur directement', 'undefined'], 'Même un return 5 devient Promise.resolve(5).'),
      q('Quelle méthode attend que TOUTES les promesses réussissent ?', ['Promise.all'], ['Promise.race', 'Promise.any'], 'Promise.all échoue dès qu’une promesse échoue.'),
      vf('await peut s’utiliser en dehors d’une fonction async dans un module ES.', true, 'C’est le « top-level await », autorisé dans les modules.'),
      q('Comment attraper l’erreur d’un await ?', ['try / catch'], ['if / else', 'switch'], 'Une promesse rejetée lève une exception au niveau du await.'),
    ],
  },
  {
    titre: 'HTML et CSS essentiels', categorie: 'Développement web', niveau: 'FACILE', tempsParQuestion: 20,
    description: 'Les balises et propriétés qu’on utilise tous les jours.',
    questions: [
      q('Quelle balise pour le titre principal d’une page ?', ['<h1>'], ['<title>', '<header>'], '<title> sert à l’onglet du navigateur, <h1> au contenu.'),
      q('Quelles propriétés appartiennent à Flexbox ?', ['justify-content', 'align-items'], ['grid-template-columns', 'float'], 'grid-template-columns appartient à Grid.'),
      vf('L’attribut alt d’une image est utile aux lecteurs d’écran.', true, 'Il décrit l’image aux personnes qui ne la voient pas.'),
      q('Quel sélecteur cible l’élément d’id « menu » ?', ['#menu'], ['.menu', 'menu'], '# pour un id, . pour une classe.'),
      q('Quelle unité dépend de la taille de police de la racine ?', ['rem'], ['px', '%'], 'rem = root em : relatif à la police de <html>.'),
    ],
  },
  {
    titre: 'Fractions et pourcentages', categorie: 'Mathématiques', niveau: 'MOYEN', tempsParQuestion: 25,
    description: 'Les calculs du quotidien, sans calculatrice.',
    questions: [
      q('Combien font 20 % de 150 ?', ['30'], ['20', '35'], '150 × 0,2 = 30.'),
      q('Quelle fraction est égale à 0,75 ?', ['3/4'], ['2/3', '7/5'], '3 ÷ 4 = 0,75.'),
      vf('Augmenter de 10 % puis baisser de 10 % ramène au prix de départ.', false, '100 → 110 → 99 : on perd 1 %.'),
      q('Combien font 1/3 + 1/6 ?', ['1/2'], ['2/9', '1/9'], '2/6 + 1/6 = 3/6 = 1/2.'),
      q('Un prix passe de 80 € à 100 €. De combien a-t-il augmenté ?', ['25 %'], ['20 %', '80 %'], '20 / 80 = 0,25.'),
    ],
  },
  {
    titre: 'Le modèle OSI et TCP/IP', categorie: 'Réseau', niveau: 'MOYEN', tempsParQuestion: 25,
    description: 'Les couches, les protocoles et les ports à connaître.',
    questions: [
      q('Quel port utilise HTTPS par défaut ?', ['443'], ['80', '22'], 'HTTPS = HTTP + TLS, sur le port 443.'),
      q('Lesquels sont des protocoles de la couche transport ?', ['TCP', 'UDP'], ['IP', 'HTTP'], 'IP est en couche réseau, HTTP en couche application.'),
      q('Combien de couches compte le modèle OSI ?', ['7'], ['4', '5'], 'Physique, liaison, réseau, transport, session, présentation, application.'),
      vf('Une adresse IPv4 fait 32 bits.', true, '4 octets de 8 bits : par exemple 192.168.1.10.'),
      q('Quel masque correspond à /24 ?', ['255.255.255.0'], ['255.255.0.0', '255.0.0.0'], '24 bits à 1 : trois octets à 255.'),
    ],
  },
  {
    titre: 'Sécurité web : les failles classiques', categorie: 'Cybersécurité', niveau: 'DIFFICILE', tempsParQuestion: 30,
    description: 'Injections SQL, XSS, CSRF : comprendre pour mieux se protéger.',
    questions: [
      q('Quelle défense bloque l’injection SQL ?', ['Les requêtes paramétrées'], ['Cacher les messages d’erreur', 'Le HTTPS'], 'Les valeurs ne sont jamais interprétées comme du SQL.'),
      q('Pourquoi un cookie de session doit-il être httpOnly ?', ['Pour que JavaScript ne puisse pas le lire (vol par XSS)'], ['Pour qu’il expire plus vite', 'Pour qu’il passe en HTTP'], 'Un script injecté ne peut pas voler un cookie httpOnly.'),
      q('Quels algorithmes conviennent pour hacher des mots de passe ?', ['bcrypt', 'Argon2'], ['MD5', 'SHA-1'], 'MD5 et SHA-1 sont bien trop rapides : faciles à casser par force brute.'),
      vf('SameSite=Strict protège un cookie contre le CSRF.', true, 'Le navigateur ne l’envoie jamais depuis un autre site.'),
      q('Que signifie IDOR ?', ['Accéder à l’objet d’un autre en changeant un identifiant'], ['Une injection dans le DOM', 'Un déni de service'], 'Insecure Direct Object Reference : d’où les 404 sur les quiz des autres.'),
    ],
  },
  {
    titre: 'Git au quotidien', categorie: 'Développement web', niveau: 'FACILE', tempsParQuestion: 20, statut: 'SOUMIS',
    description: 'Branches, commits et Pull Requests.',
    questions: [
      q('Quelle commande crée une branche et s’y place ?', ['git checkout -b'], ['git branch -d', 'git merge'], 'Ou git switch -c.'),
      q('Que fait git pull ?', ['git fetch puis git merge'], ['git push puis git fetch', 'Il supprime les branches'], 'Il récupère puis fusionne.'),
      vf('git commit envoie le commit sur GitHub.', false, 'C’est git push qui envoie.'),
      q('Quel fichier liste ce que Git doit ignorer ?', ['.gitignore'], ['.gitkeep', 'README.md'], 'Par exemple node_modules/ et .env.'),
      q('Que montre git status ?', ['L’état des fichiers et la branche courante'], ['L’historique complet', 'Les branches distantes'], 'À taper avant chaque commit !'),
    ],
  },
  {
    titre: 'Suites numériques', categorie: 'Mathématiques', niveau: 'DIFFICILE', tempsParQuestion: 30, statut: 'REFUSE',
    motif: 'Les questions 2 et 4 n’ont pas d’explication, et la question 5 a deux réponses possibles. Merci de corriger.',
    description: 'Arithmétiques, géométriques, limites.',
    questions: [
      q('u(n) = 3n + 2. Que vaut u(4) ?', ['14'], ['12', '11'], '3 × 4 + 2 = 14.'),
      q('Raison de la suite 2, 6, 18, 54 ?', ['3'], ['4', '2'], undefined),
      q('Somme des entiers de 1 à 100 ?', ['5050'], ['5000', '10100'], '100 × 101 / 2.'),
      vf('Une suite croissante tend forcément vers +∞.', false, undefined),
      q('u(n+1) = u(n) + 5 : quelle suite ?', ['Arithmétique'], ['Géométrique', 'Constante'], 'On ajoute 5 à chaque fois.'),
    ],
  },
  {
    titre: 'Les bases de SQL', categorie: 'Développement web', niveau: 'MOYEN', tempsParQuestion: 25, statut: 'BROUILLON',
    description: 'SELECT, WHERE, JOIN (en cours d’écriture).',
    questions: [
      q('Quel mot-clé filtre les lignes ?', ['WHERE'], ['ORDER BY', 'GROUP BY'], 'ORDER BY trie, GROUP BY regroupe.'),
      q('Quelle jointure garde toutes les lignes de gauche ?', ['LEFT JOIN'], ['INNER JOIN', 'CROSS JOIN'], 'Les colonnes de droite valent NULL sans correspondance.'),
    ],
  },
  {
    titre: 'Ancien quiz HTML4', categorie: 'Développement web', niveau: 'FACILE', tempsParQuestion: 20, statut: 'ARCHIVE',
    description: 'Remplacé par « HTML et CSS essentiels ».',
    questions: [
      q('Quelle balise pour centrer en HTML4 ?', ['<center>'], ['<middle>', '<align>'], 'Elle est obsolète : on utilise le CSS.'),
      q('Quelle balise pour un texte en gras ?', ['<b>'], ['<g>', '<fat>'], '<strong> est préférable pour le sens.'),
      vf('Les tableaux servaient à la mise en page.', true, 'Une pratique abandonnée au profit du CSS.'),
      q('Quel attribut pour la couleur de fond ?', ['bgcolor'], ['bg', 'fond'], 'Obsolète, remplacé par background-color.'),
      q('Quelle balise pour un saut de ligne ?', ['<br>'], ['<lb>', '<nl>'], 'Toujours valable en HTML5.'),
    ],
  },
];
