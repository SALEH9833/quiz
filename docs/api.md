# API, version 1

Toutes les routes commencent par /api/v1. Les réponses sont en JSON.
Identifiants : UUID v7. Un identifiant mal formé renvoie 400.
Noms des champs JSON : camelCase, en entrée comme en sortie (la base de données garde le snake_case).
Session : JWT dans un cookie httpOnly. Erreurs : 400 données invalides, 401 non connecté, 403 rôle insuffisant, 404 introuvable, 409 conflit avec une règle de gestion.

## Comptes, fonctionnalites/comptes

| Méthode | Route | Accès | Corps / paramètres | Besoin |
| --- | --- | --- | --- | --- |
| POST | /comptes/inscription | Public | { pseudo, email, motDePasse } | BF-P09 |
| POST | /comptes/connexion | Public | { email, motDePasse } | BF-P09 |
| POST | /comptes/mot-de-passe-oublie | Public | { email } : envoie un lien valable 30 min, une fois ; 204 que le compte existe ou non | BF-P09 |
| POST | /comptes/reinitialiser | Public | { jeton, nouveauMotDePasse } : 400 LIEN_INVALIDE si faux, expiré ou déjà utilisé ; les sessions ouvertes avant sont déconnectées | BF-P09 |
| POST | /comptes/deconnexion | Connecté |  | BF-P09 |
| GET | /comptes/moi | Public (null si invité) |  |  |
| PATCH | /comptes/moi | Connecté | { pseudo?, avatar?, email?, nouveauMotDePasse?, motDePasseActuel? } | BF-P11 |
| GET | /comptes/moi/parties | Connecté | (50 dernières parties terminées) | BF-P10 |

Inscription, connexion et modification du profil : 10 essais au maximum par 15 minutes et par adresse IP. Connexion : 10 échecs par adresse IP et par e-mail, et 50 échecs par adresse IP seule (contre le password spraying). Un corps de requête trop gros répond 413.
Changer l'e-mail ou le mot de passe exige motDePasseActuel (403 s'il est faux). avatar: null retire l'avatar ; sinon une adresse https://.

## Quiz publics et classements

| Méthode | Route | Accès | Corps / paramètres | Besoin |
| --- | --- | --- | --- | --- |
| GET | /categories | Public | : les catégories communes et celles qui ont un quiz publié (filtre du catalogue) | BF-P01 |
| GET | /quiz | Public | ?categorie=&niveau=&q=&page= (12 par page) | BF-P01, BF-P02 |
| GET | /quiz/:id | Public |  | BF-P03 |
| GET | /quiz/:id/classement | Public | (10 premiers) | BF-P08, RG-14 |
| GET | /classement | Public | (20 premiers : somme des meilleures parties sur chaque quiz publié) | BF-P08, RG-14 |

## Parties, fonctionnalites/parties

| Méthode | Route | Accès | Corps / paramètres | Besoin |
| --- | --- | --- | --- | --- |
| POST | /parties | Public | { quizId } | BF-P04 |
| GET | /parties/:id | Auteur de la partie | (question en cours, chrono non relancé) | BF-P04 |
| POST | /parties/:id/reponses | Auteur de la partie | { questionId, reponseIds } ou { questionId, texte } pour une réponse courte ou numérique (100 caractères au plus) ou { questionId, textes } pour un texte à trous (un mot par trou) | BF-P05, RG-10 à RG-13 |
| GET | /parties/:id/resultat | Auteur de la partie | (409 avant la fin) | BF-P06 |
| GET | /partages/:jeton | Public |  | BF-P07, RG-15 |

## Espace créateur, fonctionnalites/quiz

Toutes ces routes exigent le rôle CREATEUR ou ADMIN (sinon 403). Un quiz qui n'appartient pas à l'utilisateur renvoie 404.

| Méthode | Route | Accès | Corps / paramètres | Besoin |
| --- | --- | --- | --- | --- |
| GET | /createur/quiz | Créateur |  | BF-C04 |
| POST | /createur/quiz | Créateur | { titre, description?, niveau, categorieId, image? } (image : une adresse /api/v1/images/..., commune à tout le quiz, null pour la retirer) : le temps se règle question par question ; la réponse donne dureeTotale (la somme des temps) | BF-C01 |
| GET | /createur/quiz/:id | Auteur |  | BF-C01, BF-C02 |
| PATCH | /createur/quiz/:id | Auteur | mêmes champs, tous facultatifs | BF-C01, RG-04 |
| DELETE | /createur/quiz/:id | Auteur | (brouillon uniquement) | RG-01 |
| POST | /createur/quiz/:id/questions | Auteur | { type, enonce, explication?, extraitCode?, image?, temps? (5 à 300 s, 30 par défaut), reponses: [{ texte, estCorrecte, image? }] } ; image d'une réponse (QCM et sondage) : une image envoyée (/api/v1/images/…), le texte devient alors facultatif ; formules LaTeX entre $ … $ ou $$ … $$ dans l'énoncé, les réponses et l'explication (affichées par KaTeX) ; type QCM_UNIQUE, QCM_MULTIPLE, VRAI_FAUX ou REPONSE_COURTE (1 à 6 réponses acceptées, toutes justes, 100 caractères au plus) ou NUMERIQUE (une réponse : la valeur attendue, et marge? positive, 0 par défaut) ou ORDRE (2 à 6 éléments, donnés dans le bon ordre) ou TROUS (énoncé avec les mots entre crochets, sans reponses) ou SONDAGE (2 à 6 choix, aucun correct) | BF-C02, BF-C03, RG-06 à RG-08 |
| POST | /createur/quiz/:id/questions/import | Auteur | { questions: [...] } (1 à 200, même format qu'une question) : tout ou rien ; 400 « Question N : … » ; renvoie { importees } | BF-C02 |
| PATCH | /createur/questions/:id | Auteur | même corps : remplace l'énoncé et toutes les réponses ; sans temps, la question garde le sien | BF-C02 |
| PUT | /createur/questions/:id/temps | Auteur | { temps } (5 à 300 s) : change seulement le temps de la question (depuis sa carte) ; quiz modifiable | BF-C02 |
| PUT | /createur/questions/:id/bareme | Auteur | { bareme } (0 à 100, par quarts de point) : change seulement les points de la question (depuis sa carte) ; quiz modifiable | BF-C02 |
| PUT | /createur/quiz/:id/questions/reglage | Auteur | { temps?, bareme? } : le même temps et/ou les mêmes points pour toutes les questions ; quiz modifiable | BF-C02 |
| DELETE | /createur/questions/:id | Auteur | Les questions suivantes sont renumérotées (1, 2, 3... sans trou) | BF-C02 |
| PUT | /createur/quiz/:id/ordre | Auteur | { questionIds } : toutes les questions, dans le nouvel ordre | BF-C02 |
| GET | /createur/quiz/:id/verification | Auteur | { problemes: [...] } : ce que la vérification automatique demande encore (liste vide : prêt à publier) | BF-C04, RG-03 |
| POST | /createur/quiz/:id/publier | Auteur | Publie tout de suite (statut PUBLIE, mode PUBLIC), sans administration, si la vérification passe ; sinon 409 code VERIFICATION avec la liste. L'ancienne adresse /soumettre fait la même chose | BF-C04, RG-02, RG-03 |
| GET | /createur/quiz/:id/statistiques | Auteur |  | BF-C05 |
| GET | /createur/quiz/:id/parties | Auteur | ?type=&du=&au= facultatifs : les parties terminées du quiz (rapport) | BF-C05 |
| GET | /createur/parties | Créateur | filtres facultatifs : ?categorieId= (un identifiant ou sans), ?type= (QUIZ, EXAMEN, SESSION), ?du= et ?au= (AAAA-MM-JJ, inclus) : les parties de SES quiz seulement (export) ; chaque partie a son type | BF-C05 |
| GET | /createur/categories | Créateur | : { categories, sansCategorie } : les communes et les siennes (l'admin : toutes), avec commune, parMoi, modifiable, nombreQuiz ; sansCategorie = ses quiz sans catégorie | BF-A03 |
| POST | /createur/categories | Créateur | { nom } : une catégorie à lui seul (l'admin : une commune) ; 409 s'il en a déjà une de ce nom | BF-A03 |
| PATCH | /createur/categories/:id | Créateur | { nom } : les siennes seulement (404 sinon) ; l'admin, toutes | BF-A03 |
| DELETE | /createur/categories/:id | Créateur | : supprime une de SES catégories (l'admin : n'importe laquelle) ; ses quiz passent dans « Sans catégorie » ; renvoie { quizDeplaces } | BF-A03 |

Une question ou un quiz déjà joué (puis dépublié) ne peut plus être supprimé ni avoir ses réponses remplacées : 409.

## Administration, fonctionnalites/admin

Toutes ces routes exigent le rôle ADMIN.

| Méthode | Route | Corps / paramètres | Besoin |
| --- | --- | --- | --- |
| GET | /admin/quiz | ?statut=PUBLIE (BROUILLON, REFUSE, ARCHIVE) ; sans les examens ; mode PUBLIC ou PRIVE | BF-A01 |
| GET | /admin/quiz/:id |  | BF-A01 |
| PATCH | /admin/quiz/:id | { decision: retirer (motif de 5 à 500 caractères, envoyé au professeur par e-mail) \| depublier \| archiver } ; seulement un quiz publié | BF-A01, BF-A02, RG-01 |
| POST | /admin/categories | { nom } | BF-A03 |
| DELETE | /admin/categories/:id | : ses quiz passent dans « Sans catégorie » | BF-A03 |
| POST | /admin/utilisateurs | { pseudo, email, role: JOUEUR \| CREATEUR \| ADMIN } : crée le compte sans mot de passe, envoie le lien d'activation (7 jours) et le rend : 201 { utilisateur, lien, expireLe } ; 409 si le pseudo ou l'e-mail existe | BF-A04 |
| GET | /admin/utilisateurs | ?role=&q=&page= (20 par page ; q cherche dans le pseudo et l'e-mail) | BF-A04 |
| DELETE | /admin/utilisateurs/:id | Admin | Supprime le compte et ses parties ; 409 pour son propre compte ou pour un auteur de quiz (à désactiver plutôt) | BF-A04 |
| PATCH | /admin/utilisateurs/:id | { role?, actif? } (409 sur son propre compte) | BF-A04, RG-17 |
| POST | /admin/utilisateurs/:id/reinitialisation | : { lien, expireLe }, un lien de nouveau mot de passe valable 24 h, à transmettre à la personne | BF-A04 |
| GET | /admin/tableau-de-bord |  | BF-A05 |
| GET | /admin/parties | ?quizId= ou ?categorieId= (avec ?type=, ?du=, ?au=), tous créateurs confondus | BF-A06 |
| PATCH | /admin/parties/:id | { retireeDuClassement: true \| false } | BF-A06 |

## Demandes de compte professeur, fonctionnalites/professeurs

| Méthode | Route | Accès | Corps / paramètres | Besoin |
| --- | --- | --- | --- | --- |
| POST | /professeurs/demandes | Public ou joueur connecté | { etablissement, matiere, message, lien? } et, pour un invité, { pseudo, email } : enregistre seulement la demande (aucun compte créé), envoie un accusé de réception et prévient les admins ; 409 si une demande attend déjà pour cet e-mail, si le pseudo est pris ou si le compte est déjà professeur | Demande prof |
| GET | /professeurs/demandes/moi | Connecté | La dernière demande de son e-mail (EN_ATTENTE, ACCEPTEE ou REFUSEE, motifRefus) ou null | Demande prof |
| GET | /admin/demandes-professeur | Admin | ?statut=EN_ATTENTE (par défaut), ACCEPTEE, REFUSEE ou TOUTES ; aActiver : compte créé dont le mot de passe n'est pas encore choisi | Demande prof |
| PATCH | /admin/demandes-professeur/:id | Admin | { decision: ACCEPTEE } ou { decision: REFUSEE, motif } ; 409 si déjà traitée | Demande prof |
| POST | /admin/demandes-professeur/:id/activation | Admin | Renvoie un nouveau lien d'activation ; 409 si le compte est déjà activé | Demande prof |

Acceptée : si un compte existe avec cet e-mail, il devient CREATEUR (une seule personne, un seul compte) ; sinon un compte CREATEUR est créé (pseudo demandé, ou pseudo_2 s'il a été pris entre temps) et un e-mail envoie le lien /activer/:jeton, valable 7 jours, une fois. Ce lien prouve que l'adresse est bien la sienne : il y choisit son mot de passe (POST /comptes/reinitialiser), puis se connecte.

Le lien de preuve doit commencer par https://. 10 demandes au plus par heure et par adresse IP.

## Examens, fonctionnalites/examens et fonctionnalites/parties

Un examen est un quiz créé avec mode: "EXAMEN". Il n'apparaît jamais dans le catalogue, les classements ni les partages,
ne passe pas par la validation de l'admin et ne se joue que par les élèves inscrits par son professeur.

| Méthode | Route | Accès | Corps / paramètres |
| --- | --- | --- | --- |
| GET | /createur/examens | Professeur | : ses examens, avec incidentsNonVus |
| GET | /createur/examens/:id | Professeur | : l'examen et ses élèves (statut, score, incidents) |
| POST | /createur/examens/:id/eleves | Professeur | { identifiant } : pseudo ou e-mail d'un compte joueur |
| DELETE | /createur/examens/:id/eleves/:eleveId | Professeur | (409 si l'élève a commencé) |
| POST | /createur/examens/:id/eleves/:eleveId/tentative | Professeur | : une tentative de plus, après une exclusion |
| POST | /createur/examens/:id/invitation | Professeur | { expireLe? } (AAAA-MM-JJ, inclus) : crée ou remplace le code d'invitation (8 caractères) ; renvoie { code, expireLe } |
| DELETE | /createur/examens/:id/invitation | Professeur | : désactive le code (les élèves inscrits le restent) |
| POST | /createur/examens/:id/ouvrir / fermer | Professeur | (ouvrir : 5 questions et 1 élève au moins) |
| POST | /createur/examens/:id/incidents/vus | Professeur |  |
| GET | /examens, /examens/:id | Élève | : ses examens et leur statut |
| POST | /parties/examen | Élève inscrit | { quizId } : commence (cookie « partie » = ce navigateur) |
| POST | /parties/:id/incidents | Élève / participant | { type } : ONGLET_CACHE, FENETRE_QUITTEE, PLEIN_ECRAN_QUITTE, AUTRE_ONGLET, PAGE_QUITTEE, COPIE. Examen ou session surveillée : exclut (sauf COPIE, seulement notée). Session libre : alerte le professeur sans exclure, au plus une par type toutes les 3 s |

Pendant un examen, POST /parties/:id/reponses ne révèle ni correction ni points. Une réponse venue d'un autre
navigateur, ou un nouveau départ pendant une partie en cours, exclut l'élève (409, code: "EXCLU").

## Sessions en direct, fonctionnalites/sessions et fonctionnalites/parties

Comme Wayground (ex-Quizizz) : le professeur lance un de ses quiz (même non publié), les participants rejoignent
sans compte avec un code à 6 chiffres, un lien ou un QR code. Ils attendent dans une salle d'attente jusqu'à ce
que le professeur lance le test, puis jouent chacun à leur rythme. À la fin : podium des 3 meilleurs et liste des écarts.

| Méthode | Route | Accès | Corps / paramètres |
| --- | --- | --- | --- |
| POST | /parties/essai | Professeur | { quizId } : le professeur essaie son propre quiz (brouillon, examen…) comme un élève ; correction visible, sans surveillance ; la partie ne compte ni dans les statistiques, ni dans les rapports, ni au classement, et s'efface après 3 heures |
| POST | /createur/sessions | Professeur | { quizId, surveillee?, appareils?, avertissements?, ordreAleatoire? } : un, deux ou les trois parmi ORDINATEUR, TABLETTE, TELEPHONE (les trois par défaut) ; avertissements (0, 1 ou 2) avant l'exclusion d'une session surveillée ; ordreAleatoire (true par défaut) : chacun à son rythme ; false : en direct, toute la classe sur la même question en même temps (ordre de l'éditeur, réponses comprises), avec correction puis classement après chaque question |
| GET | /createur/sessions | Professeur | : ses 50 dernières sessions |
| GET | /createur/sessions/:id | Professeur | : la session (etape : ATTENTE, EN_COURS, TERMINEE), connectes (en ligne il y a moins de 10 s) et ses participants (statut, score, avancement, appareil, écarts, enLigne, doublon : nom presque identique à un autre) |
| DELETE | /createur/sessions/:id/participants/:participantId | Professeur | : retire un participant (doublon, intrus) ; 409 s'il a déjà commencé |
| PATCH | /createur/sessions/:id | Professeur | { appareils } : change les appareils autorisés avant le lancement (409 DEJA_LANCE après) |
| POST | /createur/sessions/:id/pause | Professeur | : gèle les chronos de tous ; les réponses attendent (409 EN_PAUSE) |
| POST | /createur/sessions/:id/reprendre | Professeur | : relance les chronos (le temps de la pause n'est pas compté) |
| POST | /createur/sessions/:id/participants/:participantId/retour | Professeur | { decision } : ACCEPTE (l'élève exclu reprend sa question, chrono neuf) ou REFUSE (il garde son score) |
| POST | /createur/sessions/:id/lancer | Professeur | : ouvre le test à toute la salle ; 409 si déjà lancé |
| POST | /createur/sessions (devoir) | Professeur | { quizId, devoir: true, echeance } : devoir à la maison, ouvert tout de suite (ni salle d'attente ni direct), chacun entre avec le code quand il veut ; echeance : date ISO dans le futur (un an au plus) ou null (sans date limite) ; après la date limite : 409 DELAI_DEPASSE pour entrer, commencer ou répondre, et la partie en cours s'arrête |
| PUT | /createur/sessions/:id/echeance | Professeur | { echeance } : change la date limite de toute la classe (ou null) ; 409 PAS_UN_DEVOIR pour une session en classe |
| PUT | /createur/sessions/:id/participants/:participantId/echeance | Professeur | { echeance } : une date limite à part pour un élève (malade, absent), ou null (la même que la classe) |
| POST | /createur/sessions/:id/temps | Professeur | { secondes } (5 à 60, 10 par défaut) : ajoute ce temps à la question en cours de chaque élève (en direct : à la question de la salle), autant de fois que nécessaire ; renvoie { ajoute, total, parties } ; 409 PAS_EN_COURS avant le lancement ou après la fin |
| POST | /createur/sessions/:id/suivante | Professeur | Session en direct : passe tout de suite à l'étape suivante (QUESTION → CORRECTION, puis la question suivante ou le podium final) ; 409 EN_PAUSE ou PAS_EN_COURS |
| POST | /createur/sessions/:id/fermer | Professeur | : plus personne ne rejoint, les parties en cours s'arrêtent |
| DELETE | /createur/sessions/:id | Professeur | : efface de l'historique une session terminée (409 OUVERTE sinon) |
| DELETE | /createur/sessions | Professeur | : efface toutes ses sessions terminées, { supprimees } |
| GET | /sessions/:code | Public | : le quiz, les appareils autorisés, la surveillance, lancee ; 30 codes inconnus (404) par 10 minutes et par adresse IP, puis 429 (contre la recherche de codes au hasard) |
| POST | /sessions/:code/participants | Public | { participant, appareil? } : entre dans la salle (cookie « participant », 6 h) ; 403 APPAREIL_INTERDIT, 409 NOM_PRIS, 409 DEJA_DANS_LA_SESSION si ce navigateur y est déjà (même exclu) |
| GET | /sessions/participant | Cookie participant | : statut ATTENTE, LANCEE ou FERMEE, son personnage, la salle (noms, personnages, réactions) ; une fois fini ou exclu, aussi l'avancement et les scores des autres ; 404 RETIRE si le professeur l'a retiré |
| GET | /sessions/participant/direct | Cookie participant | Session en direct, interrogée chaque seconde : { statut, exclu, score, direct } ; direct = { phase (QUESTION, CORRECTION, CLASSEMENT), rang, nombre, temps, tempsRestant, repondus, actifs, question, moi } ; les bonnes réponses et la répartition des choix seulement après la question, le top 5 pendant CLASSEMENT |
| GET | /sessions/participant/pouls | Cookie participant | : signe de vie toutes les 3 s pendant le test (le professeur voit qui est connecté) ; renvoie statut, tempsAjoute et la partie en cours { position, tempsRestant } pour recaler le chrono ; 404 RETIRE |
| POST | /sessions/participant/retour | Cookie participant | : un élève exclu demande à revenir (une seule fois) ; 409 sinon |
| PATCH | /sessions/participant | Cookie participant | { avatar } (0 à 9999) : change de personnage ; 409 DEJA_COMMENCE après le début |
| POST | /sessions/participant/reaction | Cookie participant | { reaction } : coucou, feu, rire, cool, bravo ou fete ; visible 4 s par la salle et le professeur |
| POST | /sessions/participant/commencer | Cookie participant | : démarre sa partie (201) ou la reprend (200) ; 409 ATTENTE, FERMEE, DEJA_PASSE, EXCLU |

L'appareil est déduit du User-Agent par le serveur (la page ne peut annoncer que « TABLETTE » pour un iPad, qui se présente
comme un Mac). Le chronomètre ne démarre qu'au commencer. Une session surveillée applique les règles d'un examen :
recharger la page après avoir commencé exclut le participant. Un participant exclu ou qui a fini reste sur la session et suit
la progression de la salle jusqu'au podium. Les parties de session n'entrent pas dans les classements.

Personnages : le nombre avatar (0 à 9999) décrit un personnage dessiné côté client (composants/Personnage.jsx) :
couleur, forme, yeux, bouche, accessoire, soit 1 728 combinaisons. Le serveur en tire un au hasard à l'entrée (migration 006).

Images (BF-C03) : une adresse https:// ou une image envoyée sur le site (voir plus bas, POST /createur/images).

## État d'avancement

Mot de passe oublié : le lien est construit avec URL_SITE (jamais avec l'en-tête Host de la requête). Sans service d'envoi
configuré, l'e-mail s'affiche dans la console du serveur.

API complète en version 2.5.0 : toutes les routes de ce fichier sont faites et couvertes par les tests automatiques (351 tests, npm test). Le préfixe reste /api/v1 : les routes de la V2 se sont ajoutées sans casser celles de la V1.

### Invitations aux examens

| Méthode | Route | Accès | Corps / paramètres |
| --- | --- | --- | --- |
| GET | /invitations/:code | Public | : { titre, professeur, nombreQuestions, ouvert, expireLe } ; 404 si inconnu, expiré ou désactivé (20 essais ratés par quart d'heure) |
| POST | /invitations/:code | Connecté | : inscrit l'utilisateur à l'examen ; { examenId, titre, ouvert, dejaInscrit } |

## Réponse courte

L'élève tape sa réponse au lieu de choisir. Les réponses acceptées ne sont jamais envoyées pendant la question.
La comparaison ignore les majuscules, les accents, les espaces en trop, les guillemets autour et la ponctuation à la fin.
Après la réponse, la correction renvoie reponsesAcceptees. Le texte tapé est gardé (texteSaisi dans le résultat de la partie).
En direct, la réponse se donne avec { questionId, texte } et les réponses acceptées n'apparaissent qu'à la correction.

## Numérique

L'élève tape un nombre, avec une virgule ou un point, et des espaces s'il veut (1 000).
La réponse est juste si l'écart avec la valeur attendue ne dépasse pas la marge de la question. Un texte qui n'est pas un nombre est faux.
La valeur attendue n'est jamais envoyée pendant la question. Après la réponse : reponsesAcceptees (la valeur) et marge.
Dans l'import Excel ou CSV : type Numérique, la valeur dans Réponse A, l'écart dans la colonne Marge (facultative).

## Remettre dans l'ordre

Le professeur donne les éléments dans le bon ordre. L'élève les reçoit toujours mélangés, jamais déjà dans le bon ordre, avec le même mélange s'il recharge la page.
L'élève renvoie reponseIds avec TOUS les éléments, dans son ordre. C'est juste seulement si tout l'ordre est bon (pas de points partiels).
Le résultat de la partie donne, pour chaque élément, sa position chez l'élève (position). En direct, la correction donne le nombre d'élèves qui ont trouvé (justes).
Dans l'import Excel ou CSV : type Ordre, les éléments dans Réponse A, B, C… dans le bon ordre.

## Texte à trous

Le professeur écrit l'énoncé avec les mots à trouver entre crochets : HTTPS utilise le port [443]. Plusieurs mots acceptés : [Context|Contexte]. De 1 à 6 trous.
L'énoncé est gardé avec ___ à la place de chaque mot, et une réponse par trou. Les mots ne sont jamais envoyés pendant la question.
L'élève envoie textes, un mot par trou dans l'ordre. C'est juste si tous les trous sont justes (majuscules, accents et ponctuation autour ne comptent pas).
Le résultat donne texteSaisi (les mots tapés, en JSON) et, pour chaque trou, choisie = trouvé. En direct, choisiePar = le nombre d'élèves qui ont trouvé ce trou.

## Sondage

De 2 à 6 choix, aucun n'est bon. L'élève en choisit un seul. La réponse vaut 0 point et correcte = null : le sondage ne compte ni dans les bonnes réponses ni dans le nombre de questions notées.
En direct, la correction montre combien d'élèves ont choisi chaque réponse.

## Sessions : déroulé piloté et dernière réponse

POST /createur/sessions accepte pilote (booléen, false par défaut), utile seulement avec ordreAleatoire = false : la correction et le classement ne passent plus tout seuls, le professeur avance avec POST /createur/sessions/:id/suivante (correction, puis classement, puis question suivante). Avec pilote, chrono (secondes par question, 5 à 300, 10 par défaut ; null pour aucun chrono) : la même durée pour toutes les questions, modifiable à tout moment par PATCH /createur/sessions/:id { "chrono": 30 } (compte dès la question suivante), et +10 s avec POST /createur/sessions/:id/temps. Depuis la correction, le corps { "sauterClassement": true } passe directement à la question suivante (ou au podium final).
GET /createur/sessions/:id : chaque participant a derniereReponse { correcte (true, false ou null pour un sondage), le, recente (moins de 3 s) }. La session a pilote, et direct.pilote en direct.

## Salle, reprise et images

PATCH /createur/sessions/:id : appareils, ordreAleatoire, pilote, sansCorrection et melanger jusqu'au lancement (409 après) ; retardataires (booléen) tant que la session est ouverte.
Une fois le test lancé, POST /sessions/:code/participants répond 409 DEJA_LANCE, sauf si la session accepte les retardataires.
POST /createur/sessions/:id/participants/:participantId/reprise : le professeur autorise un élève à reprendre (connexion perdue ou exclusion). Rouvrir le test ne compte pas comme un écart ; un exclu revient où il en était.
POST /createur/images (créateur) : le corps est l'image elle-même (Content-Type image/png, image/jpeg ou image/webp, 1 Mo au plus, format vérifié sur les premiers octets). Réponse 201 { url }. GET /images/:id la sert à tous. Le champ image d'une question accepte https:// ou cette adresse.

## Annonces du site

GET /annonces : les annonces actives (10 au plus), pour tout le monde.

GET /admin/annonces, POST /admin/annonces, PATCH /admin/annonces/:id, DELETE /admin/annonces/:id : administration seulement. Champs : titre (3 à 80), texte (280 au plus), lien (https://... ou une page du site commençant par /), bouton (30 au plus), image (une image envoyée sur le site), active (vrai ou faux), reactions (vrai par défaut : j'aime et commentaires permis ; faux : seulement une information). 30 annonces au plus.

## Arriver après le lancement

POST /sessions/:code/participants après le lancement : le participant est créé avec acces EN_ATTENTE (sauf si le professeur a choisi retardataires: true). GET /sessions/participant renvoie acces (EN_ATTENTE, REFUSE ou null). POST /sessions/participant/commencer : 409 ACCES_EN_ATTENTE ou 403 ACCES_REFUSE tant qu'il n'est pas accepté.

POST /createur/sessions/:id/participants/:participantId/acces avec { "decision": "ACCEPTE" } ou { "decision": "REFUSE" }. Dans la liste des participants, statut vaut DEMANDE ou REFUSE pour ces élèves, et aRattraper donne le nombre de questions déjà passées qu'un élève arrivé en retard doit encore jouer.

GET /sessions/participant/direct renvoie rattrapage (question, rang, tempsRestant, temps, reste) tant que l'élève rattrape ; null ensuite. Sa réponse à une question rattrapée renvoie { rattrapage: true, correcte, points, score }.

## Classes

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| GET | /createur/classes | Professeur | Ses classes, avec le nombre d'élèves et le code d'invitation |
| POST | /createur/classes | Professeur | { nom } (2 à 60 caractères) : crée la classe et son code d'invitation (8 caractères) ; 409 si le nom existe déjà |
| GET | /createur/classes/:id | Professeur | La classe et ses élèves (pseudo, e-mail, prénom et nom importés, compte activé ou non) |
| PATCH | /createur/classes/:id | Professeur | { nom } : renommer |
| DELETE | /createur/classes/:id | Professeur | Supprime la classe (les comptes des élèves restent) |
| POST | /createur/classes/:id/code | Professeur | Un nouveau code (l'ancien ne marche plus) |
| DELETE | /createur/classes/:id/code | Professeur | Ferme les invitations par code |
| POST | /createur/classes/:id/eleves/import | Professeur | { eleves: [{ prenom, nom?, email }] }, 200 au plus : crée les comptes manquants (e-mail pour choisir le mot de passe, lien /bienvenue valable 7 jours), ajoute et prévient les comptes existants ; { crees, ajoutes, deja, erreurs } |
| POST | /createur/classes/:id/eleves/:eleveId/activation | Professeur | Renvoie le lien d'activation d'un compte pas encore activé |
| DELETE | /createur/classes/:id/eleves/:eleveId | Professeur | Retire l'élève de la classe (son compte reste) |
| GET | /classes/invitation/:code | Public | Nom de la classe, professeur, nombre d'élèves |
| POST | /classes/invitation/:code | Élève connecté | Rejoint la classe ; 403 pour un compte professeur ; 409 DEJA_UNE_CLASSE s'il est déjà dans une autre classe (un élève n'a qu'une classe ; seul le professeur le retire) |
| GET | /mes-classes | Élève connecté | Ses classes |
| POST | /createur/sessions (devoir de classe) | Professeur | { quizId, devoir: true, echeance, classeId } : le devoir est réservé aux élèves de la classe (connectés) ; chacun y a sa ligne dès le départ ; entrer avec le code sans compte : 403 DEVOIR_DE_CLASSE |
| GET | /createur/classes/:id/notes | Professeur | Le tableau de notes : les devoirs de la classe et, pour chaque élève, ses points (rendu, exclu) |
| POST | /createur/examens/:id/classe | Professeur | { classeId } : inscrit à l'examen tous les élèves de la classe (prévenus par e-mail) ; { inscrits } |
| GET | /mes-devoirs | Élève connecté | Les devoirs de ses classes : statut (A_FAIRE, EN_COURS, RENDU, MANQUE, EXCLU), date limite (la sienne si prolongée), points |
| POST | /mes-devoirs/:id/ouvrir | Élève connecté | Entre dans le devoir sous son nom (cookie participant) ; renvoie le code pour la salle /rejoindre |

## Messages et avis de classe

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| GET | /messages | Connecté | Ses conversations : la personne, le dernier message, les non lus |
| GET | /messages/contacts | Connecté | À qui il peut écrire : l'élève aux professeurs de ses classes ; le professeur à ses élèves et à l'administration ; l'administrateur aux professeurs (jamais d'élève à élève) |
| GET | /messages/compteurs | Connecté | { messages, avis } non lus (pour le menu) |
| GET | /messages/:id | Connecté | La conversation avec cette personne (les 200 derniers messages) ; ceux reçus deviennent lus |
| POST | /messages/:id | Connecté | { texte } (2000 caractères au plus) ; 30 messages par 10 minutes ; un e-mail au destinataire au premier message non lu |
| GET | /createur/classes/:id/avis | Professeur | Les avis publiés pour la classe |
| POST | /createur/classes/:id/avis | Professeur | { titre, texte, courriel? } : un avis à toute la classe, et par e-mail si courriel |
| DELETE | /createur/classes/:id/avis/:avisId | Professeur | Supprimer un avis |
| GET | /mes-avis | Élève connecté | Les avis de ses classes (nouveau = pas encore vu), puis tout devient vu |

## Annonces : réactions et commentaires (avec ou sans compte)

Un visiteur sans compte est reconnu par le cookie « visiteur » (un identifiant tiré au hasard, httpOnly, un an). Il garde ainsi sa réaction et peut effacer ses propres commentaires.
Une annonce dont le champ reactions vaut false est seulement une information : réagir ou commenter répond 403, et elle n'apparaît pas dans /annonces/interactions.

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| GET | /annonces/interactions | Public | Pour chaque annonce active qui permet les réactions : j'aime, je n'aime pas, nombre de commentaires, et la réaction de la personne (compte ou cookie visiteur) |
| GET | /annonces/:id/interactions | Public | Les compteurs et les commentaires d'une annonce ; roleAuteur vaut VISITEUR pour un commentaire sans compte ; supprimable : le sien, ou tous pour l'administration |
| PUT | /annonces/:id/reaction | Public | { valeur } : 1 (j'aime), -1 (je n'aime pas) ou 0 (retirer) ; une réaction par compte ou par visiteur ; 60 par 10 minutes (par compte, ou par adresse IP sans compte) |
| POST | /annonces/:id/commentaires | Public | { texte, nom? } (texte de 2 à 1000 caractères ; nom de 2 à 40, « Visiteur » par défaut, seulement sans compte) ; sans compte, un texte avec un lien répond 400 ; 10 commentaires par 10 minutes |
| DELETE | /annonces/:id/commentaires/:commentaireId | Public | L'auteur (compte ou visiteur) efface le sien ; l'administration efface n'importe lequel (modération) |

## Avis sur le site, fonctionnalites/avis

Un avis est publié tout de suite sur l'accueil. L'administration relit les nouveaux, les garde, les retire ou les supprime.

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| GET | /avis | Public | Les 12 derniers avis publiés, leur nombre et la note moyenne : { avis, nombre, moyenne } |
| POST | /avis | Public | { note, texte, nom? } : note entière de 1 à 5, texte de 5 à 500 caractères, nom comme pour un commentaire ; sans compte, pas de lien ; 3 avis par heure (par compte, ou par adresse IP) |
| GET | /admin/avis | Admin | Tous les avis, les nouveaux (vu = false) d'abord, avec l'e-mail de l'auteur s'il a un compte |
| PATCH | /admin/avis/:id | Admin | { publie? } : true remet sur l'accueil, false retire ; sans champ, garde l'avis tel quel ; dans tous les cas l'avis devient vu |
| DELETE | /admin/avis/:id | Admin | Supprime l'avis |

## Profils des professeurs et abonnements, fonctionnalites/profils

Un professeur visible : compte actif, rôle CREATEUR ou ADMIN, profil public. La liste ne montre que ceux qui ont une présentation ou un quiz public.

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| GET | /profs | Public | ?q= (pseudo, matière ou établissement), ?matiere=, ?page= (12 par page) : les professeurs, les plus suivis d'abord, avec abonnes et quiz |
| GET | /profs/matieres | Public | Les matières des professeurs (pour le filtre) |
| GET | /profs/:pseudo | Public | La page du professeur : bio, matière, établissement, contact { courriel, whatsapp, lien }, ses quiz publics, abonnes ; abonne et courriels pour la personne connectée ; moi si c'est sa propre page. Jamais son e-mail de compte |
| POST | /profs/:pseudo/abonnement | Connecté | { courriels? } (vrai par défaut) : s'abonner ; 409 pour soi-même |
| DELETE | /profs/:pseudo/abonnement | Connecté | Se désabonner |
| GET | /mes-abonnements | Connecté | { profs, fil } : les professeurs suivis et les 30 derniers quiz publics publiés par eux |
| PATCH | /mes-abonnements/:pseudo | Connecté | { courriels } : un e-mail à chaque nouveau quiz, ou non |
| GET | /createur/profil | Professeur | Son profil public et son nombre d'abonnés |
| PUT | /createur/profil | Professeur | { bio? (500), matiere? (100), etablissement? (150), contactCourriel?, contactWhatsapp? (+ et 8 à 15 chiffres), contactLien? (https://), profilPublic? } |

Quand un quiz public passe à l'état publié, ses abonnés qui le veulent reçoivent un e-mail (200 au plus par quiz, l'offre gratuite de Brevo en envoie 300 par jour). Un e-mail raté ne bloque pas la publication.

## Cours, fonctionnalites/cours

Un cours visible de tous : publié, pas masqué par l'administration, d'un professeur actif. Son contenu est du texte avec une mise en forme simple (## titre, - liste, 1. liste, > à retenir, deux étoiles de chaque côté pour le gras, trois accents graves pour du code), rendue sans HTML par le client.

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| GET | /cours | Public | ?q= (titre, résumé, module ou professeur), ?module= (sans tenir compte des majuscules), ?niveau=, ?prof= (pseudo), ?page= (12 par page) |
| GET | /cours/modules | Public | Les modules, avec le nombre de cours et de professeurs |
| GET | /cours/:id | Public | Le cours, son contenu et ses quiz publics ; un brouillon ou un cours masqué : 404, sauf pour son auteur (auteur = true) et l'administration (moderation = true) |
| GET | /createur/cours | Professeur | Ses cours (brouillons, publiés, masqués) |
| GET | /createur/cours/modules | Professeur | Les modules déjà utilisés (suggestions) |
| GET | /createur/cours/:id | Professeur | Son cours, avec quizIds |
| POST | /createur/cours | Professeur | { titre (3 à 120), resume? (300), module (2 à 100), niveau?, image? (image envoyée sur le site), contenu (30 000 au plus), publie?, quizIds? (20 au plus, ses quiz publics publiés) } ; publier demande 50 caractères de contenu |
| PUT | /createur/cours/:id | Professeur | Les mêmes champs ; à la première publication, ses abonnés reçoivent un e-mail |
| DELETE | /createur/cours/:id | Professeur | Supprime son cours |
| PATCH | /admin/cours/:id | Admin | { masque } : masquer ou remettre un cours |

GET /profs/:pseudo renvoie aussi ses cours ; GET /profs donne cours (leur nombre) ; GET /mes-abonnements mélange quiz et cours dans le fil (type QUIZ ou COURS).

## Recommandations et professeurs recommandés

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| GET | /profs/recommandes | Public | 4 professeurs à découvrir : connecté, d'abord ceux qui ont des quiz dans les catégories qu'il a jouées (raison) et qu'il ne suit pas ; puis les plus suivis et recommandés |
| PUT | /profs/:pseudo/recommandation | Connecté | { texte } (10 à 500) : écrire ou modifier sa recommandation (une par professeur) ; 409 pour soi-même ; 10 par heure |
| DELETE | /profs/:pseudo/recommandation | Connecté | Retirer la sienne |
| PATCH | /createur/recommandations/:id | Professeur | { masque } : masquer ou remettre une recommandation de sa page |
| DELETE | /admin/recommandations/:id | Admin | Supprimer une recommandation (modération) |

GET /profs/:pseudo renvoie aussi recommandations (auteur, texte, date, mienne ; le professeur voit aussi celles qu'il a masquées) et maRecommandation. GET /profs donne recommandations (leur nombre) et trie par abonnés plus recommandations.

## Visibilité des quiz

Un quiz a trois modes : PUBLIC, EXAMEN et PRIVE. Un quiz privé est publié mais n'apparaît ni dans le catalogue, ni dans les classements, ni sur la page du professeur, ni dans les cours ; il reste utilisable en classe (sessions, devoirs). L'historique et les liens de partage des parties déjà jouées restent.

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| PUT | /createur/quiz/:id/visibilite | Professeur | { prive } : un quiz publié devient privé, ou redevient public sans nouvelle validation ; 409 pour un examen ou un quiz non publié |
| POST | /createur/examens/:id/rendre-public | Professeur | Un examen fermé : crée une copie (questions et réponses), publiée tout de suite si la vérification automatique passe, sinon laissée en brouillon ; { quizId, statut, problemes } ; 409 si l'examen n'est pas fermé ou a déjà sa copie (DEJA_PUBLIC). GET /createur/quiz donne copieDe |

## Photo de profil et discussions entre élèves

La photo s'envoie depuis l'appareil (pas d'adresse web) : le navigateur la recadre en carré de 320 px. Elle s'affiche à côté du pseudo dans les messages, les discussions de classe, les classements, les commentaires, les avis et la liste des élèves.

| Méthode | Route | Qui | Rôle |
| --- | --- | --- | --- |
| POST | /comptes/moi/photo | Connecté | Corps brut image (PNG, JPEG, WebP ou GIF, 1 Mo au plus) ; remplace l'ancienne ; 201 { avatar } ; 10 par heure |
| DELETE | /comptes/moi/photo | Connecté | Retire la photo |
| PATCH | /comptes/moi | Connecté | messagesDe : TOUS (tout le monde peut m'écrire) ou CLASSE (ma classe et mes professeurs) ; avatar n'accepte plus que null |
| GET | /messages/recherche?q= | Connecté | Comptes dont le pseudo commence par q (2 à 30 caractères), 10 au plus, sans ceux qui m'ont bloqué ni ceux qui n'acceptent que leur classe |
| PUT, DELETE | /messages/:id/blocage | Connecté | Bloque ou débloque une personne (409 pour un administrateur) ; plus aucun message dans les deux sens |
| GET | /discussions | Membre ou professeur | Les discussions de mes classes : nonLus, dernierTexte, membres, discussionOuverte |
| GET, POST | /discussions/:id | Membre ou professeur | Les 150 derniers messages (marque la discussion lue) ; envoyer { texte } (60 par 10 minutes, 409 si fermée sauf pour le professeur) |
| DELETE | /discussions/:id/messages/:messageId | Auteur ou professeur | Efface un message de la classe |
| PATCH | /createur/classes/:id/discussion | Professeur | { ouverte } : ferme ou rouvre la discussion de la classe |
| POST | /signalements | Connecté | { messageId ou messageClasseId, motif } (3 à 300 caractères) ; un signalement par message et par personne |
| GET | /admin/signalements | Administrateur | Les signalements, avec le texte et l'auteur du message |
| PATCH | /admin/signalements/:id | Administrateur | { effacerMessage } : classe le signalement, et efface le message si demandé |

## Espace élève

GET /comptes/moi renvoie aussi classe ({ id, nom, professeur }) pour un élève, null sinon. Un élève ne peut pas déposer de demande de compte professeur (403 COMPTE_ELEVE) ; un administrateur qui le nomme professeur le retire de sa classe.

## Journal de sécurité

GET /admin/securite (Admin) : les derniers événements (connexions échouées, limites atteintes, accès refusés, sondes), ?type= pour filtrer.

## Déroulé sans correction, image du quiz, choix puis validation (v2.12.0)

POST /createur/sessions accepte sansCorrection (booléen, false par défaut), utile seulement avec ordreAleatoire = true : chacun avance à son rythme et, comme pour un examen, POST /parties/:id/reponses ne renvoie que questionSuivante, tempsRestant et terminee (ni correcte, ni points, ni score) ; GET /parties/:id/resultat donne le score sans la correction. La session renvoie sansCorrection, et examen vaut true. Le professeur voit tout dans le suivi.
Le quiz a un champ image (facultatif) : renvoyé dans quiz.image au départ de la partie, en la reprenant et dans la session du professeur. L'élève le voit au-dessus de chaque question, avant l'image de la question, l'énoncé puis les réponses.
Côté élève, une réponse QCM, vrai/faux ou sondage n'est envoyée qu'après le bouton Valider (un autre clic change le choix).
Réponse tapée (courte, numérique, trous) : la virgule décimale vaut le point (0,667 = 0.667).

## Cours en chapitres (v2.14.0)

POST et PUT /createur/cours acceptent en plus categorieId (une catégorie commune, ou null) et chapitres : une liste de 30 au plus, dans l'ordre, chacun { titre (2 à 120), niveau (FACILE, MOYEN, DIFFICILE), contenu (20 000 caractères au plus), quizId (un de ses quiz publics publiés, ou null) }. La liste remplace les chapitres existants. Pour publier, l'introduction et les chapitres doivent faire ensemble au moins 50 caractères. Corps de requête : 1 Mo au plus.
GET /cours/:id renvoie domaine, categorieId et chapitres [{ id, ordre, titre, niveau, contenu, quiz: { id, titre, nombreQuestions } ou null }]. Un mini-quiz qui n'est plus public renvoie null.
GET /cours accepte domaine (identifiant de catégorie) ; chaque cours a domaine et nombreChapitres ; la recherche q regarde aussi les titres des chapitres.
GET /cours/domaines : les domaines qui ont des cours publiés, avec le nombre de cours et leurs modules.
Dans le texte d'un cours ou d'un chapitre, :::exercice, :::solution, :::astuce et :::attention (titre facultatif après) ouvrent une boîte, fermée par ::: seul.
L'import (PDF, .txt, .md, .html, texte collé) se fait dans le navigateur : seul le texte obtenu est envoyé.

## Terminaux des cours (v2.15.0)

Dans le texte d'un chapitre, :::terminal js (ou javascript, python, py, sql, html, css) ouvre un terminal, fermé par ::: seul. Avant une ligne --- base : le code de départ ; après --- base (SQL) : les tables créées avant chaque exécution ; après --- attendu : le résultat attendu.
Le code tourne dans le navigateur, pas sur le serveur : GET /bac-a-sable.html est une page isolée (cadre sandbox allow-scripts, origine opaque) avec sa propre politique de sécurité (scripts d'ici et de cdn.jsdelivr.net pour Pyodide et sql.js, aucune autre connexion) ; le code de l'élève y tourne dans un travailleur, arrêté au bout de 10 secondes. L'aperçu HTML/CSS est un cadre sandbox sans aucun script.

## Cours prêts à importer (v2.16.0)

Les fichiers client/public/exemples/cours/*.md (servis sous /exemples/cours/) commencent par des lignes TITRE, RÉSUMÉ, DOMAINE, MODULE et NIVEAU ; chaque chapitre (# Titre) peut commencer par une ligne « Niveau : Facile | Moyen | Difficile ». L'import de l'éditeur remplit ces champs et choisit le domaine dont le nom correspond (sans tenir compte des accents ni des majuscules). La migration 044 ajoute les catégories communes Programmation et Bases de données.

## Petits tests dans les cours (v2.17.0)

Dans le texte d'un chapitre, :::question (la question sur la même ligne ou en dessous) ouvre un test, fermé par ::: seul : des lignes - [x] (juste) et - [ ] (fausse), plusieurs - [x] pour cocher plusieurs réponses ; ou une ligne avec des trous [[réponse]] (variantes séparées par |, sans tenir compte des majuscules) ; puis --- explication facultatif. Corrigé dans le navigateur, rien n'est envoyé au serveur ; les tests réussis sont gardés sur l'appareil de l'élève.

## Erreurs fréquentes d'un quiz (v2.18.0)

GET /createur/quiz/:id/statistiques renvoie en plus, pour chaque question : type, ratees (réponses fausses), sansReponse (rien choisi ni écrit avant la fin du chrono), choix [{ id, texte, image, correcte, choisie }] pour les QCM, vrai/faux et sondages, et erreursSaisies [{ texte, nombre }] (les 5 mauvaises réponses tapées les plus fréquentes, sans tenir compte des majuscules ni des espaces autour) pour les réponses courtes, numériques et textes à trous. Les essais du professeur ne comptent pas.

## Double authentification (v2.19.0)

POST /comptes/connexion : si le compte a la double authentification, la réponse est { deuxFacteurs: true, jeton } sans cookie de session ; le jeton vaut 5 minutes.
POST /comptes/connexion/code { jeton, code } : code à 6 chiffres de l'application, ou code de secours (xxxxx-xxxxx, usage unique) ; pose le cookie de session. 401 CODE_FAUX ou JETON_EXPIRE. 5 codes faux par quart d'heure au plus.
POST /comptes/moi/deux-facteurs/preparer : { secret, adresse } (adresse otpauth:// pour le QR code) ; 409 si déjà active.
POST /comptes/moi/deux-facteurs/activer { code } : { codesSecours } (8 codes, montrés une seule fois).
POST /comptes/moi/deux-facteurs/desactiver { motDePasse, code } : 204. POST /comptes/moi/deux-facteurs/codes-secours { motDePasse, code } : de nouveaux codes, les anciens ne valent plus.
GET /comptes/moi renvoie deuxFacteursActif. En production, toutes les routes /admin répondent 403 DEUX_FACTEURS_REQUIS tant que l'administrateur ne l'a pas activée (ADMIN_2FA=facultatif dans l'environnement pour ne pas l'exiger).
La clé est chiffrée en base (AES-256-GCM, clé tirée de JWT_SECRET) : changer JWT_SECRET oblige chaque compte à réactiver la double authentification. Téléphone et codes de secours perdus : dans la base, UPDATE utilisateur SET deux_facteurs_actif = false, deux_facteurs_secret = NULL, deux_facteurs_secours = '{}' WHERE email = '…';

## Aperçus des liens partagés (v2.20.0)

Ce ne sont pas des routes de l'API : le serveur réécrit les balises title, description, canonical, og: et twitter: de index.html pour /quiz/:id, /jouer/:id, /cours/:id et /prof/:pseudo (fichier serveur/src/partage.js), pour que WhatsApp, Facebook ou LinkedIn montrent le titre du contenu.
Seul ce qui est public est repris : quiz PUBLIE et PUBLIC, cours publié et non masqué, profil public d'un professeur actif. Sinon, et pour toutes les autres pages, l'aperçu reste celui de l'accueil, avec l'image client/public/images/partage.png (1200 x 630).
Les textes sont échappés ; une image n'est reprise que si c'est une image du site (/api/v1/images/…) ou une adresse https. Si la base ne répond pas, la page part avec l'aperçu général.
Après un changement, l'aperçu déjà gardé par Facebook ou LinkedIn se rafraîchit avec leurs outils (Facebook Sharing Debugger, LinkedIn Post Inspector) ; WhatsApp garde le sien quelque temps.

## Langue de l'interface (v2.21.0)

Chaque requête du site envoie l'en-tête X-Langue (fr, en ou ar), la langue choisie sur l'appareil. Le champ erreur des réponses est dans cette langue (français sans en-tête ou avec une langue inconnue). Un compte connecté retient sa langue (utilisateur.langue, renvoyée par GET /comptes/moi) : ses e-mails partent dans cette langue. Mot de passe oublié et demande de compte professeur : l'e-mail part dans la langue du site au moment de la demande.

## Notifications (v2.23.0)

GET /notifications/cle : { active, cle } ; active vaut false si les clés VAPID ne sont pas réglées.
GET /notifications/reglages (connecté) : { active, types, appareils, tous }. PUT /notifications/reglages { types } : une liste parmi MESSAGE, CLASSE, EXAMEN, ABONNEMENT, COMPTE.
POST /notifications/abonnement { endpoint, keys: { p256dh, auth } } : abonne cet appareil (10 par compte, le plus ancien laisse sa place). L'endpoint doit être en https chez un vrai service de notification (fcm.googleapis.com, push.services.mozilla.com, push.apple.com, notify.windows.com), sinon 400 : le serveur n'envoie jamais de requête vers une adresse choisie par un visiteur.
POST /notifications/desabonnement { endpoint } : 204.
Envois : nouveau message privé (MESSAGE), avis ou devoir de la classe (CLASSE), inscription à un examen (EXAMEN), nouveau quiz ou cours d'un professeur suivi (ABONNEMENT), compte devenu professeur (COMPTE). Le titre et le texte sont dans la langue du compte ; un appareil désabonné (404 ou 410 du service) est oublié.

## Indexation (v2.24.0)

GET /sitemap.xml : le plan du site, généré à chaque demande (gardé 1 h) : les pages du site, chaque quiz publié et public, chaque cours publié et non masqué, chaque profil public de professeur, avec lastmod et les versions ?langue=en et ?langue=ar (xhtml:link hreflang).
Les pages HTML (serveur/src/partage.js) : titre, description, adresse canonique, og:locale, hreflang (fr, en, ar, x-default) et données structurées JSON-LD (Quiz, Course, ProfilePage, WebSite à l'accueil). ?langue=en ou ar : html lang et dir, titres traduits, canonique avec la langue ; le site retient cette langue. Les espaces privés (/createur, /admin, /profil, /compte, /partie, /examen, /partage, liens d'activation), /connexion et /jouer reçoivent meta robots noindex.

## Ordre des questions (v2.25.0)

POST /createur/sessions accepte melanger (booléen, false par défaut), utile avec ordreAleatoire = true et pour un devoir. false : chaque élève reçoit les questions et les réponses dans l'ordre de l'éditeur, le même pour tous. true : l'ordre des questions et des réponses est mélangé pour chaque élève, stable s'il recharge la page. En direct (ordreAleatoire = false), melanger vaut toujours false. La session renvoie melanger ; PATCH /createur/sessions/:id { "melanger": true } le change jusqu'au lancement. Migration 048 : les sessions créées avant gardent l'ordre mélangé.
