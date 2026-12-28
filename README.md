# Application de quiz

Application web pour créer des quiz éducatifs et y jouer : classement, chronomètre, partage du score.
En classe, un professeur peut aussi faire passer un examen surveillé ou lancer une session en direct
que les élèves rejoignent sans compte, avec un code ou un QR code (comme Wayground).

Pile technique : React 19 (Vite, React Router), Express 5, PostgreSQL 18, Node.js 22.

## État du projet

Version v2.19.0, en ligne sur [quiz.salehmahamatsaleh.com](https://quiz.salehmahamatsaleh.com) (407 tests automatiques).
E-mails envoyés par Brevo depuis noreply@yummadev.com ; contact : contact@yummadev.com.

Fait : Cahier des charges ([docs/cahier-des-charges](docs/cahier-des-charges/))

Fait : Diagrammes UML : cas d'utilisation (dont cours et terminaux), classes, séquence (dont l'exécution d'un terminal), états-transitions, modèle relationnel ([docs/uml](docs/uml/))

Fait : Version 1 (v1.0.0) : catalogue, parties, examens surveillés, sessions en direct, administration

Fait : Version 2 (v2.0.0 à v2.5.0) : barème et note sur 20, devoirs à la maison, mode essai, import Moodle, classes, notes de classe, messages, annonces avec réactions, avis, espace élève, barre d'onglets sur téléphone

Fait : Phase 8 (v2.11.0 à v2.20.0) : formules et réponses en image, image commune au quiz, déroulé sans correction, accueil « Que voulez-vous faire ? », cours en chapitres avec import, terminaux d'entraînement, petits tests après chaque partie, sept cours prêts à importer, erreurs fréquentes, double authentification, aperçus des liens partagés et page sur les limites de la surveillance
Fait : Phase 7 (v2.6.0 à v2.10.0) : profils publics des professeurs, abonnements, section Cours, recommandations, quiz privés, examen rendu public, classes de 130 élèves, photos de profil, discussion de classe et messages entre élèves, publication directe des quiz (vérification automatique, sans validation de l'administration)

Fait : Mise en ligne (Render et Neon) : voir [docs/deploiement.md](docs/deploiement.md)

Fait : E-mails avec Brevo et le domaine yummadev.com

Fait : Mesure d'audience avec Cloudflare Web Analytics

[ ] Recette manuelle complète, avec de vrais téléphones ([docs/recette.md](docs/recette.md))

Fait : Phase 9 (v2.20.0 à v2.25.0) : aperçus des liens partagés, page sur les limites de la surveillance, thème clair, sombre ou automatique, tout le site en français, anglais et arabe (messages du serveur et e-mails compris), application installable, notifications et indexation

Prévu ensuite : publicité et contenus payants (phase 10).

### Versions

| Version | Contenu |
| --- | --- |
| v1.0.0 | La première version complète, en ligne |
| v2.0.0 | Barème par question et note sur 20, devoir à la maison avec date limite et prolongation, mode essai du professeur, import Moodle XML, classes avec import d'élèves, devoirs et tableau de notes de classe |
| v2.1.0 | Messages entre élève, professeur et administration ; avis du professeur à sa classe |
| v2.1.1 | Menu de l'accueil : plus rien d'allumé en bas de la page |
| v2.2.0 | Annonces : j'aime, je n'aime pas et commentaires modérés |
| v2.3.0 | Espace élève : une seule classe, rôle Élève, arrivée dans son espace à la connexion |
| v2.4.0 | Réagir et commenter les annonces sans compte, une seule annonce sur l'accueil, section Avis |
| v2.5.0 | Barre d'onglets sur téléphone et tablette, annonces « information seulement », avis publiés tout de suite |
| v2.5.1 | Documentation de la version 2 |
| v2.6.0 | Profils publics des professeurs, page Professeurs, abonnements avec fil et e-mail à chaque nouveau quiz |
| v2.7.0 | Section Cours : écrire un cours, le ranger par module, lui attacher des quiz ; recherche par cours, module et professeur ; retour vers la page d'avant |
| v2.8.0 | Recommandations des professeurs, professeurs recommandés, quiz privés, examen rendu public par une copie à valider |
| v2.8.1 | Classe de 130 élèves sur le même Wi-Fi : limite par personne et non plus par adresse IP, direct allégé |
| v2.8.2 | Téléphone : menu de l'espace cliquable, barre d'onglets dans l'espace élève |
| v2.9.0 | Photo de profil envoyée depuis l'appareil, discussion de classe, messages entre élèves avec recherche, blocage et signalements |
| v2.9.1 | Espace entre les grandes feuilles de l'accueil |
| v2.9.2 | « Modifier mon profil » réservé au professeur connecté sur sa page ; connexion revérifiée au retour sur l'onglet ; exemples de cours et de fichier Moodle ; documentation à jour |
| v2.9.3 | Nouvelle discussion : la liste des contacts défile dans sa carte, titre selon le compte ; cases à cocher qui ne rétrécissent plus |
| v2.10.0 | Publication directe : le professeur publie lui-même après une vérification automatique, sans validation de l'administration ; l'administration retire un quiz avec un motif et crée des comptes |
| v2.25.1 | Correctif : les pages Sécurité (admin) et Guide du professeur plantaient (« Une erreur est survenue ») car une variable locale cachait la fonction de traduction ; même correction sur l'éditeur de question, les rapports et les tableaux de bord ; une règle de vérification du code l'empêche désormais |
| v2.25.0 | Ordre des questions au choix du professeur : en session chacun à son rythme (et en devoir), les questions suivent par défaut l'ordre du quiz, le même pour tous ; le professeur peut choisir de les mélanger pour chaque élève, au lancement ou dans la salle d'attente |
| v2.24.1 | Installation : à chaque visite depuis le navigateur, une suggestion « Installer l'application Quiz » s'affiche en bas de l'écran (Installer, ou la croix pour la cacher jusqu'à la prochaine visite) ; jamais pendant une partie, une session en direct ou un examen ; le bouton du menu et du pied de page est retiré |
| v2.24.0 | Indexation : plan du site généré à chaque visite (quiz, cours et professeurs publics, avec leurs versions anglaise et arabe), titre et description propres à chaque page, pages dans une langue avec ?langue=en ou ar et balises hreflang, données structurées (Quiz, Course, ProfilePage, WebSite), noindex sur les espaces privés et les pages de jeu |
| v2.23.0 | Application installable (PWA) : manifeste, icônes, service worker qui garde les fichiers du site et affiche une page hors connexion (l'API n'est jamais gardée), bouton « Installer l'application » et aide pour iPhone, bandeau « Nouvelle version disponible ». Notifications (Web Push) : un compte abonne ses appareils dans Mon compte et choisit ses types (messages, classe, examens, professeurs suivis, compte) ; seules les adresses des vrais services de notification sont acceptées (migration 047) |
| v2.22.0 | Traduction complète : espace élève, espace professeur, administration et salle d'examen en anglais et en arabe ; messages d'erreur du serveur dans la langue du site (en-tête X-Langue) ; chaque compte retient sa langue (migration 046) et reçoit ses e-mails dans cette langue ; test de couverture des traductions du serveur |
| v2.21.0 | Langues et thèmes : interface en français, anglais ou arabe (de droite à gauche), choisie dans l'en-tête, le menu ou le pied de page et retenue sur l'appareil ; thème clair, sombre ou automatique (comme l'appareil), sans éclair blanc au chargement ; pages publiques, cours, jeu et sessions traduits, catégories communes traduites ; vérification des traductions dans la CI (npm run traductions -w client) |
| v2.20.0 | Liens partagés : un lien vers un quiz, un cours ou un professeur montre sur WhatsApp, Facebook ou LinkedIn son titre, une description et une image (image de partage du site, ou image du cours) ; nouvelle page publique « Surveillance des examens » (ce qui est détecté, ce qui ne peut pas l'être, conseils), liée depuis le pied de page, le guide et la création de session ; icône du site aux couleurs du logo |
| v2.19.0 | Double authentification (TOTP) : QR code à scanner avec une application (Google Authenticator, 2FAS…), code à 6 chiffres demandé à la connexion, 8 codes de secours, désactivation avec mot de passe et code ; obligatoire pour l'administration en production ; clé gardée chiffrée en base |
| v2.18.0 | Rapport d'un quiz : « À retravailler » (les 3 questions les plus ratées et l'erreur la plus fréquente de chacune), et pour chaque question la part d'élèves qui a choisi chaque réponse, les mauvaises réponses tapées les plus fréquentes et ceux qui n'ont rien répondu |
| v2.17.1 | Correctifs des cours : une ligne « ::: » seule ne bloque plus la page ; un commentaire « # … » dans un terminal ou une boîte n'est plus pris pour un titre de chapitre à l'import |
| v2.17.0 | Cours façon W3Schools : un petit test corrigé tout de suite après chaque partie (choix ou texte à trous, explication, réessayer, voir la réponse) ; progression « tests réussis » par chapitre et dans le parcours ; 64 tests ajoutés aux sept cours prêts à importer ; boutons « Test à choix » et « Test à compléter » dans l'éditeur ; lien Cours dans le pied de page |
| v2.16.0 | Sept cours complets en chapitres prêts à importer (HTML et CSS, JavaScript, Python, SQL, réseaux, cybersécurité, suites numériques), dans le guide et les données de démonstration ; l'import lit le titre, le résumé, le domaine, le module et le niveau de chaque chapitre ; catégories communes Programmation et Bases de données ; cahier des charges version 7 et diagrammes UML des cours et des terminaux |
| v2.15.0 | Terminaux d'entraînement dans les cours : JavaScript, Python (Pyodide), SQL (SQLite) et HTML/CSS, exécutés dans le navigateur de l'élève, dans un cadre isolé avec sa propre politique de sécurité et arrêtés au bout de 10 secondes ; résultat attendu facultatif (« Bravo ») et base SQL cachée ; boutons pour insérer un terminal dans un chapitre |
| v2.14.0 | Cours structurés : domaine (catégorie commune), module, chapitres avec un niveau chacun et un mini-quiz facultatif ; parcours par niveau et lecture chapitre par chapitre (progression gardée dans le navigateur) ; boîtes exercice, solution à déplier, astuce, attention ; import d'un cours PDF, texte, Markdown, HTML ou collé, découpé en chapitres ; menu Accueil, Cours, Les quiz côte à côte |
| v2.13.0 | Téléphone : le menu se referme d'un appui à côté et en changeant de page, une longue ligne de code dans un cours n'élargit plus toute la page. Accueil : bloc « Que voulez-vous faire ? » (tester son niveau, un cours, sa classe, professeur) et nombre de cours ; Cours juste après Accueil dans le menu ; bouton WhatsApp seulement sur l'accueil ; un professeur ne recrée pas une catégorie qui existe déjà (commune ou à lui, sans tenir compte des accents ni des majuscules) |
| v2.12.0 | Déroulé de session chacun à son rythme sans correction ; une image commune à tout le quiz, en haut de chaque question ; QCM, vrai/faux et sondage : choisir puis Valider ; virgule ou point décimal acceptés |
| v2.11.0 | Formules mathématiques (LaTeX, affichées par KaTeX) dans les énoncés, les réponses et les explications ; une image par réponse pour les QCM et les sondages |

Chaque fusion dans main reçoit une nouvelle étiquette : une correction augmente le dernier chiffre (v2.5.1), une nouvelle fonction celui du milieu (v2.6.0), un gros changement le premier (v3.0.0).

## Fonctionnalités

| Espace | Ce qu'on y fait |
| --- | --- |
| Public | Parcourir et rechercher les quiz, jouer (questions dans un ordre différent pour chacun, chronomètre), voir la correction à la fin, partager son score, classements par quiz et global, annonces du site (réagir et commenter, avec ou sans compte, quand l'annonce le permet), avis sur le site avec une note de 1 à 5 étoiles, page Professeurs et profil public de chaque professeur (quiz publics, cours, contact, abonnés, recommandations), section Cours (domaines, modules, recherche ; cours en chapitres du plus facile au plus difficile, un petit test corrigé tout de suite après chaque partie, exercices avec solution, mini-quiz, terminaux JavaScript, Python, SQL et HTML/CSS dans le navigateur), mot de passe oublié |
| Joueur | Historique, profil avec photo envoyée depuis l'appareil, examens auxquels un professeur l'a inscrit, ou rejoints avec un code d'invitation ; s'abonner à un professeur (fil des nouveaux quiz et cours, e-mail si on le veut), le recommander ; messages privés avec n'importe qui (recherche par pseudo), réglage « qui peut m'écrire » (tout le monde ou ma classe), bloquer, signaler un message |
| Élève | Un joueur qui a rejoint une classe (une seule). Il arrive dans son espace à la connexion : ma classe, mes devoirs (à faire, rendus, notes), avis du professeur, discussion de la classe, messages avec ses camarades et ses professeurs. Seul le professeur peut le retirer de la classe |
| Session en direct (sans compte) | Rejoindre avec un code, un lien ou un QR code ; salle d'attente avec personnages et réactions ; le test démarre tout seul au lancement ; ensuite, progression de la salle et podium |
| Créateur | Créer ses quiz (8 types de questions, temps et points par question, ou les mêmes pour toutes) et les publier soi-même après une vérification automatique (un brouillon reste privé et sert déjà en classe) ; importer les questions depuis Excel, CSV, JSON, HTML ou Moodle XML ; essayer son quiz avant de le lancer (mode essai) ; statistiques ; rapports filtrés exportés en CSV, Excel ou PDF, avec les points et la note sur 20 ; ses propres catégories ; examens surveillés, avec code d'invitation ; sessions en direct (appareils autorisés, anti-triche avec 0 à 2 avertissements, +10 s, pause, déroulé piloté, retardataires, podium) ; devoirs à la maison (date limite ou aucune, prolongation pour la classe ou pour un élève) |
| Professeur et classes | Créer ses classes, inviter avec un code ou importer une liste d'élèves (200 au plus, comptes créés et e-mail d'activation) ; donner un devoir ou un examen à toute la classe ; tableau de notes exportable ; avis à la classe ; discussion de la classe (la fermer, effacer un message) ; messages avec ses élèves et l'administration |
| Profil public et cours | Remplir son profil public (présentation, matière, établissement, contact WhatsApp, e-mail ou lien) ; écrire des cours rangés par domaine et module, découpés en chapitres avec niveau, mini-quiz, exercices et terminaux, ou importés (PDF, texte, HTML) ; leur attacher ses quiz publics ; rendre un quiz privé ou de nouveau public ; rendre public un examen fermé (une copie, publiée si la vérification passe) ; masquer une recommandation de sa page |
| Demande de compte professeur | Depuis /devenir-professeur (établissement, matière, message, lien de preuve). Aucun compte n'est créé avant la décision de l'admin. Acceptée, le compte professeur est créé et un e-mail envoie le lien pour choisir son mot de passe ; un joueur garde son compte, qui devient professeur. Un élève ne peut pas faire de demande : l'administration désigne les professeurs |
| Admin | Relire les quiz publiés et retirer ceux qui ne vont pas (motif envoyé au professeur), traiter les demandes de compte professeur, créer un compte (élève, professeur ou administrateur, avec e-mail d'activation), catégories communes, comptes et rôles (désactiver ou supprimer un compte), liens de nouveau mot de passe, retrait de scores, annonces du site (avec ou sans réactions), relecture des avis (garder, retirer, supprimer), modération des commentaires, des cours et des recommandations, signalements de messages (classer, effacer le message), journal de sécurité, tableau de bord |

Téléphone et tablette : une barre d'onglets en bas de l'écran (Accueil, Cours, Rejoindre, Quiz, Mon espace), cachée pendant une partie.

Grande classe : 130 élèves sur le même Wi-Fi passent sans erreur (limite de 600 requêtes par minute par personne, 3000 par adresse IP), testé en local. Voir docs/deploiement.md.

Exemples à télécharger : [un fichier Moodle XML](client/public/exemples/exemple-moodle.xml) (10 questions sur le modèle OSI, aussi sur le site dans Importer des questions) et [un cours prêt à coller](docs/exemples/exemple-cours-modele-OSI.txt). Sept cours complets en chapitres, prêts à importer (aussi dans le guide du professeur) : [HTML et CSS](client/public/exemples/cours/html-css.md), [JavaScript](client/public/exemples/cours/javascript.md), [Python](client/public/exemples/cours/python.md), [SQL](client/public/exemples/cours/sql.md), [Réseaux](client/public/exemples/cours/reseaux.md), [Cybersécurité](client/public/exemples/cours/cybersecurite.md), [Suites numériques](client/public/exemples/cours/maths-suites.md).

Sécurité : déconnexion automatique après 30 minutes sans activité (et au plus tard 12 h après la connexion).
Sans compte, les commentaires et les avis refusent les liens, et chaque adresse IP a une limite (contre les robots).

Sécurité du code : Dependabot propose les mises à jour des dépendances et CodeQL analyse le code à chaque pull request.
Pour signaler une faille : voir [SECURITY.md](SECURITY.md) ou /.well-known/security.txt sur le site.

Audience : Cloudflare Web Analytics compte les visiteurs, les pages vues, les pays et les appareils, sans cookie.
Les chiffres se lisent sur dash.cloudflare.com, dans Observability, Analytics, Web analytics.

Anti-triche (examens et sessions) : changement d'onglet ou d'application, sortie du plein écran, autre onglet du site,
page rechargée, autre navigateur, tentative de copie. En examen, le premier écart exclut. En session, le professeur choisit :
alertes seulement, exclusion immédiate, ou 1 ou 2 avertissements avant l'exclusion ; l'élève exclu peut demander à revenir.
Ce que la surveillance ne peut pas voir (un deuxième appareil, une autre personne, une photo de l'écran) est expliqué sur la page publique /surveillance-des-examens.

## Première installation

Il faut Node.js 22 et PostgreSQL 18.

    npm install                                   # depuis la racine : client et serveur (workspaces npm)

Étape 1 : Créer la base de développement : CREATE DATABASE quiz_dev OWNER quiz;

Étape 2 : Copier serveur/.env.example en serveur/.env et le remplir : DATABASE_URL, JWT_SECRET
(48 octets aléatoires : node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"), URL_SITE.

Étape 3 : Créer les tables puis remplir la base de démonstration :

    npm run migrer -w serveur
    npm run semer

## Lancer en développement

Deux terminaux, depuis la racine :

    npm run dev:serveur   # API Express sur http://localhost:3001
    npm run dev:client    # React sur http://localhost:5173

Ouvrir http://localhost:5173. Vite renvoie /api vers Express : une seule origine, donc les cookies httpOnly passent sans CORS.

### Sessions en direct depuis un téléphone

Les téléphones des élèves ne peuvent pas ouvrir localhost. Sur le même Wi-Fi, lancer le client avec
npm run dev:client:reseau et ouvrir l'adresse « Network » affichée par Vite (ex. http://192.168.1.20:5173) :
le lien et le QR code de la session utiliseront cette adresse.

## En production

    npm run build   # construit le site React dans client/dist
    npm start       # applique les migrations qui manquent, puis Express sert l'API et le site sur le même port

Le pas-à-pas Render + Neon : [docs/deploiement.md](docs/deploiement.md).

## Mettre la base à jour

Après un git pull qui ajoute un fichier dans serveur/migrations/ (actuellement 001 à 035) :

    npm run migrer -w serveur   # applique seulement les migrations qui manquent (table « migration »)

En production, rien à faire : npm start applique les migrations qui manquent avant de lancer le site.
Chaque migration se termine par INSERT INTO migration (version) VALUES ('NNN_nom'); sinon elle serait rejouée.

## Données de démonstration

    npm run semer               # remplit la base de développement (refuse si elle contient déjà des comptes)
    npm run semer -- --effacer  # efface comptes, quiz et parties, puis remplit

7 comptes (admin, créateur, 4 joueurs, 1 compte désactivé), des quiz dans tous les statuts, un examen et ~25 parties.
Mot de passe de tous les comptes : demo-quiz-2026.

| Compte | Rôle |
| --- | --- |
| admin@exemple.com | Administrateur |
| createur@exemple.com | Créateur (prof_amine) |
| yasmine@, karim@, lina@, omar@exemple.com | Joueurs |
| suspendu@exemple.com | Compte désactivé |

La liste des vérifications à faire à la main : [docs/recette.md](docs/recette.md).

### Mot de passe oublié en développement

Sans service d'envoi d'e-mails, le message s'affiche dans la console du serveur (✉ E-mail pour …) : copier le lien de là.
L'admin peut aussi créer un lien depuis Utilisateurs. En production, renseigner URL_SITE (l'adresse publique du site),
et BREVO_CLE_API + COURRIEL_EXPEDITEUR pour envoyer de vrais e-mails (voir [docs/deploiement.md](docs/deploiement.md)).

## Tests automatiques (serveur)

Lanceur intégré à Node (node:test) + [Supertest](https://github.com/ladjs/supertest) : l'API est appelée sans démarrer le serveur.

Une seule fois :

Étape 1 : Créer une base séparée (elle est vidée à chaque lancement) :
CREATE DATABASE quiz_test OWNER quiz;

Étape 2 : Copier serveur/.env.test.example en serveur/.env.test et remplir le mot de passe.

Ensuite :

    npm test                          # depuis la racine ou depuis serveur/
    npm run test:unitaires -w serveur # sans base de données

tests/preparer-base.js recrée le schéma depuis migrations/ et donnees/. Il refuse toute base dont le nom ne finit pas par _test.
GitHub Actions lance les mêmes tests à chaque pull request ; on ne fusionne que si tout est vert.
Les fichiers .http du dossier tests restent utiles pour explorer l'API à la main.

## Traduire l'interface

Le texte reste écrit en français dans le code, passé à la fonction t() de client/src/outils/langue.js, par exemple t('Se connecter') ou t('Bonjour {nom}', { nom }). La traduction est cherchée dans client/src/langues/en.js et ar.js ; sans traduction, le français s'affiche. Les mots qui suivent un nombre passent par pluriel(3, 'question') ; leur entrée donne chaque forme (one, other en anglais ; zero, one, two, few, many, other en arabe).

Côté serveur, les messages d'ErreurApi et les e-mails restent écrits en français avec des {noms} ; leurs traductions sont dans serveur/src/langues/en.js et ar.js, et le test langue.test.js vérifie que chaque message d'erreur en a une.

Après avoir ajouté ou changé un texte : npm run traductions -w client. La commande compte les textes traduits et échoue s'il en manque (ajouter -- --manquants pour la liste) ; la CI la lance aussi. Les quiz et les cours écrits par les professeurs ne sont pas traduits.

## Documentation

| Fichier | Contenu |
| --- | --- |
| [docs/cahier-des-charges/](docs/cahier-des-charges/) | Cahier des charges (LaTeX et PDF) : besoins, règles de gestion, état de la V1 et de la V2 |
| [docs/api.md](docs/api.md) | Toutes les routes de l'API /api/v1 |
| [docs/recette.md](docs/recette.md) | La recette manuelle, écran par écran |
| [docs/deploiement.md](docs/deploiement.md) | Mettre en ligne : Neon (PostgreSQL 18) et Render |
| [docs/exemples/](docs/exemples/) | Un exemple de cours prêt à coller (le modèle OSI) ; le fichier Moodle XML qui va avec est dans client/public/exemples |
| [docs/uml/](docs/uml/) | Les diagrammes UML (PlantUML) ; le projet Astah est quiz.asta |
