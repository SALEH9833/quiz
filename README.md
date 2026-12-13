# Application de quiz

Application web pour créer des quiz éducatifs et y jouer : classement, chronomètre, partage du score.
En classe, un professeur peut aussi faire passer un examen surveillé ou lancer une session en direct
que les élèves rejoignent sans compte, avec un code ou un QR code (comme Wayground).

Pile technique : React 19 (Vite, React Router), Express 5, PostgreSQL 18, Node.js 22.

## État du projet

Version v1.0.0, en ligne sur [quiz.salehmahamatsaleh.com](https://quiz.salehmahamatsaleh.com) (238 tests).
Prévu ensuite : établissements, classes et messagerie.

Fait : Cahier des charges ([docs/cahier-des-charges](docs/cahier-des-charges/))

Fait : Diagrammes UML : cas d'utilisation, classes, séquence, états-transitions, modèle relationnel ([docs/uml](docs/uml/))

Fait : Architecture et mise en place du projet

Fait : Développement de la v1.0.0 et tests automatiques (238 tests, GitHub Actions)

[ ] Recette manuelle complète, avec de vrais téléphones ([docs/recette.md](docs/recette.md))

Fait : Mise en ligne (Render et Neon) : voir [docs/deploiement.md](docs/deploiement.md)

[ ] Brancher Brevo pour les e-mails (guide dans docs/deploiement.md)

Fait : Étiquette et release v1.0.0 sur GitHub

Fait : Mesure d'audience avec Cloudflare Web Analytics

## Fonctionnalités

| Espace | Ce qu'on y fait |
| --- | --- |
| Public | Parcourir et rechercher les quiz, jouer (questions dans un ordre différent pour chacun, chronomètre), voir la correction à la fin, partager son score, classements par quiz et global, mot de passe oublié |
| Joueur | Historique, profil, examens auxquels un professeur l'a inscrit, ou rejoints avec un code d'invitation |
| Session en direct (sans compte) | Rejoindre avec un code, un lien ou un QR code ; salle d'attente avec personnages et réactions ; le test démarre tout seul au lancement ; ensuite, progression de la salle et podium |
| Créateur | Créer ses quiz (ou importer les questions depuis Excel / CSV) et les soumettre ; statistiques ; rapports filtrés (catégorie, type, période) exportés en CSV, Excel ou PDF ; ses propres catégories ; examens surveillés, avec code d'invitation ; sessions en direct (appareils autorisés modifiables, anti-triche avec 0 à 2 avertissements, retrait et doublons avant le début, connectés en direct, +10 s, pause, demandes de retour, podium, tricheurs, historique) |
| Professeur | Demander un compte professeur depuis /devenir-professeur (établissement, matière, message, lien de preuve). Aucun compte n'est créé avant la décision de l'admin. Acceptée, le compte professeur est créé et un e-mail envoie le lien pour confirmer que c'est bien lui et choisir son mot de passe ; un joueur garde son compte, qui devient professeur |
| Admin | Valider ou refuser les quiz et les demandes de compte professeur, catégories communes, comptes et rôles (désactiver ou supprimer un compte), liens de nouveau mot de passe, retrait de scores, tableau de bord |

Sécurité : déconnexion automatique après 30 minutes sans activité (et au plus tard 12 h après la connexion).

Sécurité du code : Dependabot propose les mises à jour des dépendances et CodeQL analyse le code à chaque pull request.
Pour signaler une faille : voir [SECURITY.md](SECURITY.md) ou /.well-known/security.txt sur le site.

Audience : Cloudflare Web Analytics compte les visiteurs, les pages vues, les pays et les appareils, sans cookie.
Les chiffres se lisent sur dash.cloudflare.com, dans Observability, Analytics, Web analytics.

Anti-triche (examens et sessions) : changement d'onglet ou d'application, sortie du plein écran, autre onglet du site,
page rechargée, autre navigateur, tentative de copie. En examen, le premier écart exclut. En session, le professeur choisit :
alertes seulement, exclusion immédiate, ou 1 ou 2 avertissements avant l'exclusion ; l'élève exclu peut demander à revenir.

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

Après un git pull qui ajoute un fichier dans serveur/migrations/ (actuellement 001 à 013) :

    npm run migrer -w serveur   # applique seulement les migrations qui manquent (table « migration »)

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

## Documentation

| Fichier | Contenu |
| --- | --- |
| [docs/cahier-des-charges/](docs/cahier-des-charges/) | Cahier des charges (LaTeX et PDF) : besoins, règles de gestion, état de la V1 |
| [docs/api.md](docs/api.md) | Toutes les routes de l'API /api/v1 |
| [docs/recette.md](docs/recette.md) | La recette manuelle, écran par écran |
| [docs/deploiement.md](docs/deploiement.md) | Mettre en ligne : Neon (PostgreSQL 18) et Render |
| [docs/uml/](docs/uml/) | Les diagrammes UML (PlantUML) ; le projet Astah est quiz.asta |
