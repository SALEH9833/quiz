# Application de quiz

Application web pour créer des quiz éducatifs et y jouer : classement, chronomètre, partage du score.
En classe, un professeur peut aussi faire passer un **examen surveillé** ou lancer une **session en direct**
que les élèves rejoignent sans compte, avec un code ou un QR code (comme Wayground).

**Pile technique :** React 19 (Vite, React Router), Express 5, PostgreSQL 18, Node.js 22.

## État du projet

Version 1 : **fonctionnalités complètes** (36 besoins faits, 2 partiels prévus en V2 ; détail dans le cahier des charges).

- [x] Cahier des charges ([`docs/cahier-des-charges`](docs/cahier-des-charges/))
- [x] Diagrammes UML : cas d'utilisation, classes, séquence, états-transitions, modèle relationnel ([`docs/uml`](docs/uml/))
- [x] Architecture et mise en place du projet
- [x] Développement de la V1 et tests automatiques (194 tests, GitHub Actions)
- [ ] Recette manuelle complète, avec de vrais téléphones ([`docs/recette.md`](docs/recette.md))
- [ ] Mise en ligne (Render et Neon) : voir [`docs/deploiement.md`](docs/deploiement.md) ; puis un service d'envoi d'e-mails
- [ ] CHANGELOG et étiquette `v1.0.0`

## Fonctionnalités

| Espace | Ce qu'on y fait |
| --- | --- |
| **Public** | Parcourir et rechercher les quiz, jouer (questions dans un ordre différent pour chacun, chronomètre), voir la correction à la fin, partager son score, classements par quiz et global, mot de passe oublié |
| **Joueur** | Historique, profil, examens auxquels un professeur l'a inscrit |
| **Session en direct** (sans compte) | Rejoindre avec un code, un lien ou un QR code ; salle d'attente avec personnages et réactions ; le test démarre tout seul au lancement ; ensuite, progression de la salle et podium |
| **Créateur** | Créer ses quiz et les soumettre ; statistiques ; rapports triables exportés en CSV, Excel ou PDF ; catégories ; examens surveillés ; sessions en direct (un, deux ou trois types d’appareil autorisés, surveillance, retrait avant le début, classement et alertes anti-triche en direct, podium, tricheurs, historique) |
| **Admin** | Valider ou refuser les quiz, catégories (et demandes de suppression), comptes et rôles, liens de nouveau mot de passe, retrait de scores, tableau de bord |

**Anti-triche** (examens et sessions) : changement d'onglet ou d'application, sortie du plein écran, autre onglet du site,
page rechargée, autre navigateur, tentative de copie. En examen ou session surveillée, le premier écart exclut ;
en session libre, le professeur est alerté et l'élève continue.

## Première installation

Il faut Node.js 22 et PostgreSQL 18.

```bash
npm install                                   # depuis la racine : client et serveur (workspaces npm)
```

1. Créer la base de développement : `CREATE DATABASE quiz_dev OWNER quiz;`
2. Copier `serveur/.env.example` en `serveur/.env` et le remplir : `DATABASE_URL`, `JWT_SECRET`
   (48 octets aléatoires : `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`), `URL_SITE`.
3. Créer les tables puis remplir la base de démonstration :
   ```bash
   npm run migrer -w serveur
   npm run semer
   ```

## Lancer en développement

Deux terminaux, depuis la racine :
```bash
npm run dev:serveur   # API Express sur http://localhost:3001
npm run dev:client    # React sur http://localhost:5173
```
Ouvrir **http://localhost:5173**. Vite renvoie `/api` vers Express : une seule origine, donc les cookies `httpOnly` passent sans CORS.

### Sessions en direct depuis un téléphone

Les téléphones des élèves ne peuvent pas ouvrir `localhost`. Sur le même Wi-Fi, lancer le client avec
`npm run dev:client:reseau` et ouvrir l'adresse « Network » affichée par Vite (ex. `http://192.168.1.20:5173`) :
le lien et le QR code de la session utiliseront cette adresse.

## En production

```bash
npm run build   # construit le site React dans client/dist
npm start       # applique les migrations qui manquent, puis Express sert l'API et le site sur le même port
```
Le pas-à-pas Render + Neon : [`docs/deploiement.md`](docs/deploiement.md).

## Mettre la base à jour

Après un `git pull` qui ajoute un fichier dans `serveur/migrations/` (actuellement `001` à `008`) :
```bash
npm run migrer -w serveur   # applique seulement les migrations qui manquent (table « migration »)
```

## Données de démonstration

```bash
npm run semer               # remplit la base de développement (refuse si elle contient déjà des comptes)
npm run semer -- --effacer  # efface comptes, quiz et parties, puis remplit
```
7 comptes (admin, créateur, 4 joueurs, 1 compte désactivé), des quiz dans tous les statuts, un examen et ~25 parties.
Mot de passe de tous les comptes : `demo-quiz-2026`.

| Compte | Rôle |
| --- | --- |
| `admin@exemple.com` | Administrateur |
| `createur@exemple.com` | Créateur (prof_amine) |
| `yasmine@`, `karim@`, `lina@`, `omar@exemple.com` | Joueurs |
| `suspendu@exemple.com` | Compte désactivé |

La liste des vérifications à faire à la main : [`docs/recette.md`](docs/recette.md).

### Mot de passe oublié en développement

Sans service d'envoi d'e-mails, le message s'affiche dans la console du serveur (`✉ E-mail pour …`) : copier le lien de là.
L'admin peut aussi créer un lien depuis **Utilisateurs**. En production, renseigner `URL_SITE` (l'adresse publique du site)
et brancher un service d'envoi dans `serveur/src/courriel.js`.

## Tests automatiques (serveur)

Lanceur intégré à Node (`node:test`) + [Supertest](https://github.com/ladjs/supertest) : l'API est appelée sans démarrer le serveur.

**Une seule fois :**
1. Créer une base **séparée** (elle est vidée à chaque lancement) :
   `CREATE DATABASE quiz_test OWNER quiz;`
2. Copier `serveur/.env.test.example` en `serveur/.env.test` et remplir le mot de passe.

**Ensuite :**
```bash
npm test                          # depuis la racine ou depuis serveur/
npm run test:unitaires -w serveur # sans base de données
```

`tests/preparer-base.js` recrée le schéma depuis `migrations/` et `donnees/`. Il refuse toute base dont le nom ne finit pas par `_test`.
GitHub Actions lance les mêmes tests à chaque pull request ; on ne fusionne que si tout est vert.
Les fichiers `tests/*.http` restent utiles pour explorer l'API à la main.

## Documentation

| Fichier | Contenu |
| --- | --- |
| [`docs/cahier-des-charges/`](docs/cahier-des-charges/) | Cahier des charges (LaTeX et PDF) : besoins, règles de gestion, état de la V1 |
| [`docs/api.md`](docs/api.md) | Toutes les routes de l'API `/api/v1` |
| [`docs/recette.md`](docs/recette.md) | La recette manuelle, écran par écran |
| [`docs/deploiement.md`](docs/deploiement.md) | Mettre en ligne : Neon (PostgreSQL 18) et Render |
| [`docs/uml/`](docs/uml/) | Les diagrammes UML (PlantUML) ; le projet Astah est `quiz.asta` |
