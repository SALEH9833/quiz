# API — version 1

Toutes les routes commencent par `/api/v1`. Les réponses sont en JSON.
Session : JWT dans un cookie httpOnly. Erreurs : 400 données invalides, 401 non connecté, 403 rôle insuffisant, 404 introuvable.

## Comptes — `fonctionnalites/comptes`

| Méthode | Route | Accès | Besoin |
| --- | --- | --- | --- |
| POST | `/comptes/inscription` | Public | BF-P09 |
| POST | `/comptes/connexion` | Public | BF-P09 |
| POST | `/comptes/deconnexion` | Joueur | BF-P09 |
| GET | `/comptes/moi` | Public (null si invité) | — |
| PATCH | `/comptes/moi` | Joueur | BF-P11 |
| GET | `/comptes/moi/parties` | Joueur | BF-P10 |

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

| Méthode | Route | Accès | Besoin |
| --- | --- | --- | --- |
| GET | `/createur/quiz` | Créateur | BF-C04 |
| POST | `/createur/quiz` | Créateur | BF-C01 |
| PATCH | `/createur/quiz/:id` | Créateur (auteur) | BF-C01, RG-04 |
| DELETE | `/createur/quiz/:id` | Créateur (auteur) | RG-01 |
| POST | `/createur/quiz/:id/questions` | Créateur (auteur) | BF-C02, BF-C03 |
| PATCH | `/createur/questions/:id` | Créateur (auteur) | BF-C02 |
| DELETE | `/createur/questions/:id` | Créateur (auteur) | BF-C02 |
| PUT | `/createur/quiz/:id/ordre` | Créateur (auteur) | BF-C02 |
| POST | `/createur/quiz/:id/soumettre` | Créateur (auteur) | BF-C04, RG-03 |
| GET | `/createur/quiz/:id/statistiques` | Créateur (auteur) | BF-C05 |

## Administration — `fonctionnalites/admin`

| Méthode | Route | Accès | Besoin |
| --- | --- | --- | --- |
| GET | `/admin/quiz?statut=SOUMIS` | Admin | BF-A01 |
| PATCH | `/admin/quiz/:id` | Admin | BF-A01, BF-A02 |
| POST | `/admin/categories` | Admin | BF-A03 |
| PATCH | `/admin/categories/:id` | Admin | BF-A03 |
| DELETE | `/admin/categories/:id` | Admin | BF-A03 |
| GET | `/admin/utilisateurs` | Admin | BF-A04 |
| PATCH | `/admin/utilisateurs/:id` | Admin | BF-A04 |
| GET | `/admin/tableau-de-bord` | Admin | BF-A05 |
| PATCH | `/admin/parties/:id` | Admin | BF-A06 |

À préciser : l'envoi d'images (BF-C03), par adresse en V1 ou par téléversement de fichier.