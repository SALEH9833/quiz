# API — version 1

Toutes les routes commencent par `/api/v1`. Les réponses sont en JSON.
Identifiants : UUID v7. Un identifiant mal formé renvoie 400.
Noms des champs JSON : camelCase, en entrée comme en sortie (la base de données garde le snake_case).
Session : JWT dans un cookie httpOnly. Erreurs : 400 données invalides, 401 non connecté, 403 rôle insuffisant, 404 introuvable, 409 conflit avec une règle de gestion.

## Comptes — `fonctionnalites/comptes`

| Méthode | Route | Accès | Besoin |
| --- | --- | --- | --- |
| POST | `/comptes/inscription` | Public | BF-P09 |
| POST | `/comptes/connexion` | Public | BF-P09 |
| POST | `/comptes/deconnexion` | Connecté | BF-P09 |
| GET | `/comptes/moi` | Public (null si invité) | — |
| PATCH | `/comptes/moi` | Connecté | BF-P11 |
| GET | `/comptes/moi/parties` | Connecté | BF-P10 |

Inscription et connexion : 10 essais au maximum par 15 minutes et par adresse IP.

## Quiz publics — `fonctionnalites/quiz`

| Méthode | Route | Accès | Besoin |
| --- | --- | --- | --- |
| GET | `/categories` | Public | BF-P01 |
| GET | `/quiz?categorie=&niveau=&q=&page=` | Public | BF-P01, BF-P02 |
| GET | `/quiz/:id` | Public | BF-P03 |
| GET | `/quiz/:id/classement` | Public | BF-P08 |
| GET | `/classement` | Public | BF-P08 |

## Parties — `fonctionnalites/parties`

| Méthode | Route | Accès | Besoin |
| --- | --- | --- | --- |
| POST | `/parties` | Public | BF-P04 |
| POST | `/parties/:id/reponses` | Auteur de la partie | BF-P05, RG-10 à RG-13 |
| GET | `/parties/:id/resultat` | Auteur de la partie | BF-P06 |
| GET | `/partages/:jeton` | Public | BF-P07, RG-15 |

## Espace créateur — `fonctionnalites/quiz`

Toutes ces routes exigent le rôle CREATEUR ou ADMIN (sinon 403). Un quiz qui n'appartient pas à l'utilisateur renvoie 404.

| Méthode | Route | Accès | Besoin |
| --- | --- | --- | --- |
| GET | `/createur/quiz` | Créateur | BF-C04 |
| POST | `/createur/quiz` | Créateur | BF-C01 |
| GET | `/createur/quiz/:id` | Créateur (auteur) | BF-C01, BF-C02 |
| PATCH | `/createur/quiz/:id` | Créateur (auteur) | BF-C01, RG-04 |
| DELETE | `/createur/quiz/:id` | Créateur (auteur) | RG-01 |
| POST | `/createur/quiz/:id/questions` | Créateur (auteur) | BF-C02, BF-C03, RG-06 à RG-08 |
| PATCH | `/createur/questions/:id` | Créateur (auteur) | BF-C02 |
| DELETE | `/createur/questions/:id` | Créateur (auteur) | BF-C02 |
| PUT | `/createur/quiz/:id/ordre` | Créateur (auteur) | BF-C02 |
| POST | `/createur/quiz/:id/soumettre` | Créateur (auteur) | BF-C04, RG-03 |
| GET | `/createur/quiz/:id/statistiques` | Créateur (auteur) | BF-C05 |

## Administration — `fonctionnalites/admin`

| Méthode | Route | Accès | Besoin |
| --- | --- | --- | --- |
| GET | `/admin/quiz/:id` | Admin | BF-A01 |
| GET | `/admin/quiz?statut=SOUMIS` | Admin | BF-A01 |
| PATCH | `/admin/quiz/:id` | Admin | BF-A01, BF-A02 |
| POST | `/admin/categories` | Admin | BF-A03 |
| PATCH | `/admin/quiz/:id` — `{ decision: valider \| refuser \| publier \| depublier \| archiver, motif? }` | Admin | BF-A01, BF-A02, RG-01, RG-05 |
| DELETE | `/admin/categories/:id` | Admin | BF-A03 |
| GET | `/admin/utilisateurs` | Admin | BF-A04 |
| PATCH | `/admin/utilisateurs/:id` | Admin | BF-A04 |
| GET | `/admin/tableau-de-bord` | Admin | BF-A05 |
| PATCH | `/admin/parties/:id` | Admin | BF-A06 |

Images (BF-C03) : en V1, une adresse `https://` uniquement ; le téléversement de fichiers viendra en V2.

## État d'avancement

Faites : comptes (inscription, connexion, déconnexion, moi), catégories, espace créateur (liste, création, lecture, modification et suppression d'un quiz, ajout et suppression de questions, soumission).
À faire : le reste des routes ci-dessus.