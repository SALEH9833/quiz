# Recette : tester l'application à la main

À faire avant chaque mise en ligne. Les tests automatiques (npm test) vérifient l'API ; cette liste vérifie ce que voit l'utilisateur.

## Préparer

    npm run semer -- --effacer   # remplit la base de DÉVELOPPEMENT (jamais celle des tests)
    npm run dev:serveur          # terminal 1
    npm run dev:client           # terminal 2

Ouvrir http://localhost:5173. Mot de passe de tous les comptes : demo-quiz-2026.

| E-mail | Pseudo | Rôle | Particularité |
| --- | --- | --- | --- |
| admin@exemple.com | saleh_admin | Admin | |
| createur@exemple.com | prof_amine | Créateur | 10 quiz dans tous les statuts |
| yasmine@exemple.com | yasmine | Joueur | |
| karim@exemple.com | karim_dev | Joueur | |
| lina@exemple.com | lina | Joueur | |
| omar@exemple.com | omar99 | Joueur | 1 score retiré du classement |
| suspendu@exemple.com | compte_suspendu | Joueur | Désactivé : la connexion doit échouer |

Astuce : une fenêtre de navigation privée par compte, pour en avoir plusieurs connectés en même temps.

## 1. Invité (non connecté)

[ ] Le catalogue n'affiche que les quiz publiés (pas les brouillons privés, le retiré ni l'archivé)

[ ] Filtres catégorie et niveau, recherche (« javascript », « JAVASCRIPT ») ; l'URL change

[ ] Bouton Retour du navigateur : le filtre précédent revient

[ ] Recherche sans résultat → « Effacer les filtres »

[ ] Fiche d'un quiz : infos + classement, aucune question visible

[ ] /quiz/n-importe-quoi → « Quiz introuvable »

[ ] Jouer en invité : l'avertissement « pas au classement » s'affiche

[ ] Partie complète : chrono, bandeau de correction, QCM multiple (cocher + Valider)

[ ] Laisser le temps s'écouler sur une question → « Temps écoulé : pas de réponse »

[ ] F5 en pleine partie → même question, le chrono ne repart pas de zéro

[ ] Résultat : score, correction, bouton Copier ; le lien de partage s'ouvre dans une autre fenêtre privée

[ ] Ouvrir l'adresse /partie/… dans une autre fenêtre → « Partie introuvable » (anti-IDOR)

[ ] /profil, /createur, /admin → redirection vers la connexion

[ ] Classement général : compte_suspendu n'y est pas

## 2. Comptes

[ ] Inscription : pseudo trop court, e-mail invalide, mots de passe différents → messages clairs

[ ] Inscription avec le pseudo lina → « déjà utilisé »

[ ] Depuis un quiz, « Se connecter » → après connexion, retour sur le quiz

[ ] suspendu@exemple.com → « E-mail ou mot de passe incorrect »

[ ] Mauvais mot de passe → même message (on ne dit pas si l'e-mail existe)

[ ] /connexion?retour=//google.com → après connexion, on reste sur le site

[ ] Profil : historique des parties, lien « Correction »

[ ] Changer de pseudo → l'en-tête change tout de suite

[ ] Avatar en http://… → refusé ; en https://… → affiché

[ ] Changer l'e-mail avec un faux mot de passe actuel → refusé

[ ] Changer le mot de passe, se déconnecter, se reconnecter avec le nouveau

[ ] Jouer connecté → la partie apparaît dans l'historique et au classement du quiz

## 3. Créateur (createur@exemple.com)

[ ] Mes quiz : 10 quiz, statuts en couleur, motif du refus de « Suites numériques »

[ ] Nouveau quiz → éditeur ; « Brouillon privé », « Publier » grisé, « Encore 5 questions… » et la liste « À corriger avant de publier »

[ ] QCM multiple avec une seule bonne réponse cochée → message avant l'envoi

[ ] Vrai/Faux : textes fixes, on choisit seulement la bonne

[ ] Ajouter 5 questions (avec du code et une explication), réordonner ↑ ↓, modifier, supprimer

[ ] Publier → public tout de suite (catalogue), lecture seule ; un mot grossier dans le titre ou deux énoncés identiques → publication refusée avec la liste

[ ] En admin, Quiz publiés → Retirer avec un motif → le professeur reçoit l'e-mail ; il corrige puis publie à nouveau

[ ] En admin, Utilisateurs → Créer un compte (professeur) → e-mail d'activation et lien affiché

[ ] Statistiques d'un quiz publié : chiffres + taux de réussite par question

[ ] En joueur (lina), /createur → « Accès réservé »

## 4. Administration (admin@exemple.com)

[ ] Tableau de bord : plus de quiz « à valider », les professeurs publient eux-mêmes

[ ] Quiz publiés → relire un quiz : bonnes réponses visibles

[ ] Retirer sans motif → impossible ; avec motif → le professeur reçoit l'e-mail et le voit dans « Mes quiz »

[ ] Remettre en brouillon → disparaît du catalogue ; archiver un autre quiz

[ ] Utilisateurs : recherche « ya », filtre par rôle

[ ] Passer lina en Créateur → dans sa fenêtre, « Mes quiz » apparaît après rechargement

[ ] Désactiver karim_dev → dans sa fenêtre, après rechargement, il est déconnecté ; il sort du classement

[ ] Ta propre ligne : rôle et bouton verrouillés

[ ] Catégories : en ajouter une, la supprimer ; supprimer « JavaScript » → refusé (utilisée)

[ ] Scores : la partie suspecte d'omar99 (6 s) est grisée ; la réintégrer puis la retirer

## 5. Partout

[ ] Thème sombre (réglage de Windows) : tout reste lisible

[ ] Largeur mobile (F12 → icône téléphone) : menus et tableaux utilisables

[ ] Console du navigateur (F12) : aucune erreur rouge pendant tout le parcours

[ ] Couper le serveur (Ctrl+C) puis changer de page : « Le serveur ne répond pas », avec « Réessayer », pas de page blanche

## Bugs trouvés

| Où | Étapes pour reproduire | Attendu | Obtenu |
| --- | --- | --- | --- |
| | | | |

## Mode examen

Compte de démo : un examen « Contrôle : les bases de JavaScript » est déjà ouvert pour yasmine (à passer), karim_dev (rendu) et lina (exclue).

Étape 1 : createur@exemple.com → Examens → l'examen : 3 élèves, l'écart de lina est signalé (« a changé d'onglet »).

Étape 2 : yasmine@exemple.com → Mes examens → Passer l'examen → cocher les règles → Commencer : la page passe en plein écran.

Étape 3 : Pendant l'examen, appuyer sur Échap (ou changer d'onglet) : yasmine est exclue tout de suite.

Étape 4 : Retour au compte du professeur : yasmine est « Exclu » avec l'heure de l'écart → « Autoriser une nouvelle tentative ».

Étape 5 : yasmine recommence et va jusqu'au bout : « Examen terminé », score sans correction ; le professeur voit la copie rendue.

Étape 6 : Ouvrir l'examen dans un 2e navigateur pendant qu'il est en cours : exclusion « a utilisé un autre navigateur ».

Étape 7 : Export CSV / Excel / PDF depuis la page de l'examen : colonnes Statut et Écarts signalés.

## Sessions en direct (sans compte)

Étape 1 : createur@exemple.com → Sessions en direct → choisir un quiz, cliquer sur « Téléphone » (un seul appareil ; un 2e clic sur « Ordinateur » donnerait les deux, « Tous » remet les trois) → « Ouvrir la salle d'attente ».

Étape 2 : Projeter la page (bouton « Projeter en plein écran ») : code, lien et QR code s'affichent en grand.

Étape 3 : Depuis un ordinateur, ouvrir le lien : « Cette session se passe uniquement sur téléphone », impossible d'entrer.

Étape 4 : Depuis deux ou trois téléphones (même Wi-Fi, npm run dev:client:reseau) : scanner le QR code, taper un nom.
Chacun a un personnage (bouton « Changer de personnage ») et voit ceux des autres arriver, comme le professeur.
Les réactions (👋 🔥 😂 😎 👏 🎉) apparaissent quelques secondes au-dessus du personnage, chez tous et sur l'écran projeté.

Étape 5 : Rejoindre une deuxième fois avec un autre nom, puis cliquer sur la corbeille à côté de ce nom chez le professeur :
le téléphone affiche « Vous avez été retiré de la session ».

Étape 6 : « Lancer le test » : tous les téléphones passent à la question 1 ; plus personne ne peut être retiré.
Le tableau montre les scores et les barres d'avancement toutes les 2 secondes.

Étape 7 : Avec « Surveillance » cochée, chaque élève clique « Commencer le test » (plein écran) ; changer d'application exclut.
L'élève exclu reste sur la session : il voit la progression des autres. Revenir sur /rejoindre avec le même navigateur
le ramène à son exclusion (impossible de revenir sous un autre nom).
Un élève qui a fini voit aussi la progression de la salle, en direct.
En session surveillée sur ordinateur, « Entrer dans la salle » passe en plein écran ; le test démarre tout seul
au lancement (aucun clic). Un élève qui n'est plus en plein écran au départ voit un voile « Passez en plein écran »
tant qu'il n'y est pas revenu ; ensuite Échap l'exclut. Chaque arrivée s'annonce chez tous (« Karim a rejoint la salle »).
Session libre (sans « Surveillance ») : changer d'onglet ou essayer de copier affiche « Le professeur a été prévenu »
à l'élève, qui continue ; chez le professeur, l'élève a un badge « n alertes » et la carte « Anti-triche » montre
chaque écart avec l'heure, dès qu'il arrive.

Étape 8 : « Terminer et afficher le podium » : podium des 3 meilleurs (les exclus n'y sont pas), carte « Écarts détectés »
(exclus et signalés, avec l'heure), classement complet, export CSV / Excel / PDF.
Sur les téléphones, le podium et le classement final s'affichent aussi.
La carte « Tricheurs » résume, pour chacun : exclu ou signalé, les types d'écart (×n) et l'heure de chacun ;
« Aucune triche détectée » sinon.

Étape 9 : Après la fin, « Rejoindre une autre session » (ou recharger /rejoindre) ramène à la saisie du code.

## Historique, catégories, mot de passe oublié

Étape 1 : Sessions en direct → une session terminée → « Effacer » ; « Effacer les sessions terminées » (les ouvertes restent).
Sur la page de résultats : « Afficher l'anti-triche » cache ou montre les alertes et la carte Tricheurs (mémorisé).

Étape 2 : createur@ → Catégories → créer « Révisions », la renommer, puis la supprimer : ses quiz passent dans « Sans catégorie ».
Un autre professeur peut avoir sa propre catégorie « Révisions ». admin@ voit et gère aussi les catégories communes.

Étape 3 : Connexion → « Mot de passe oublié ? » → e-mail de lina@ → le lien s'affiche dans la console du serveur → l'ouvrir,
choisir un nouveau mot de passe → se connecter avec. Le lien ne marche qu'une fois, 30 minutes.

Étape 4 : admin@ → Utilisateurs → « Mot de passe oublié » sur un compte : un lien valable 24 h, à copier et transmettre.

## Temps par question et ordre des questions

Étape 1 : createur@ → un brouillon → « Ajouter une question » : le champ « Secondes pour répondre » vaut 30.
Mettre 4 ou 301 : refusé. Mettre 45 : la carte de la question affiche « 45 s pour répondre ».

Étape 2 : Sur la carte d'une question, changer le nombre de secondes puis Entrée : la valeur reste après un rechargement.
La fiche publique du quiz affiche la durée totale (la somme des temps).

Étape 3 : Supprimer la question 2 d'un quiz de 5 questions : les cartes sont numérotées 1 à 4, sans trou.

Étape 4 : Glisser une carte par son haut (souris) à une autre place : les autres se décalent, le nouvel ordre reste après un rechargement.
Sur téléphone : appui long puis glisser. Au clavier : Tab jusqu'au haut de la carte, Espace, flèches, Espace.

Étape 5 : Importer un fichier Excel avec une colonne Secondes (20, 45, vide) : les questions ont 20 s, 45 s et 30 s.

Étape 6 : Jouer le quiz : la barre du chrono de chaque question part de son propre temps.

## Déroulé en direct (la même question pour toute la classe)

Étape 1 : createur@ → Sessions en direct → choisir un quiz → Déroulé « En direct, la même pour tous » → ouvrir la salle.
L'historique affiche « en direct » pour cette session.

Étape 2 : Deux téléphones rejoignent avec le code. La salle d'attente indique « En direct : toute la classe répond à la même question ».

Étape 3 : « Lancer le test » : les deux téléphones et l'écran du professeur affichent la même question 1.
L'écran du professeur ne montre pas la bonne réponse. Le compteur indique « 0 / 2 ont répondu ».

Étape 4 : Un élève répond : son téléphone affiche « Réponse envoyée », le compteur passe à « 1 / 2 ».
Il ne peut pas répondre une deuxième fois.

Étape 5 : Le deuxième élève répond : la correction s'affiche tout de suite partout. Chaque téléphone affiche
« Bonne réponse ! +points » ou « Raté », le professeur voit la bonne réponse et combien d'élèves ont choisi chaque réponse.

Étape 6 : Après 5 s, le top 5 s'affiche (avec le rang de l'élève), puis après 5 s la question 2 commence toute seule.

Étape 7 : Pendant une question : « +10 s » rallonge le chrono de tout le monde ; « Pause » gèle le chrono et les étapes,
« Reprendre » repart d'où il en était. « Afficher la réponse » passe à la correction sans attendre,
« Question suivante » passe à la question suivante.

Étape 8 : Laisser une question sans répondre : à la fin du chrono, la correction indique « Pas de réponse à temps », 0 point.

Étape 9 : Un troisième téléphone rejoint pendant la question 3 : il arrive sur la question en cours.

Étape 10 : Après la dernière question : « Terminer : podium final » (ou le classement final puis la fin automatique).
Le professeur voit le podium, les téléphones affichent la fin de la session.

## Demande de compte professeur

Étape 1 : Sans être connecté → « Devenir professeur » → remplir le formulaire avec une vraie adresse e-mail → envoyer.
Renvoyer une demande avec le même e-mail : refusé tant que la première est en attente.

Étape 2 : admin@ → Demandes de compte professeur → « Accepter » : l'e-mail « Votre compte professeur est créé » arrive avec un lien.

Étape 3 : Ouvrir le lien, choisir un mot de passe, se connecter : le compte a l'espace professeur.
Le lien ne marche qu'une fois. « Renvoyer le lien » en envoie un nouveau et l'ancien ne marche plus.

Étape 4 : Une autre demande → « Refuser » avec un motif : la demande passe en refusée.

Étape 5 : admin@ → Utilisateurs → « Supprimer » un compte de test : il faut retaper son pseudo.
Impossible de supprimer son propre compte, ni celui d'un auteur de quiz.

## Réponse courte

Étape 1 : createur@ → un brouillon → « Ajouter une question » → type « Réponse courte ».
Mettre « Context » et une variante « Contexte », enregistrer. Une réponse vide ou en double est refusée.

Étape 2 : Publier le quiz, le jouer sur téléphone : un champ de saisie remplace les choix.
Taper « context », « CONTEXTE » ou « « Context » » : juste. Taper « le context » : faux.

Étape 3 : Le résultat montre « Votre réponse » et la liste des réponses acceptées.

Étape 4 : Session en direct avec ce quiz : chaque élève tape sa réponse, le professeur ne voit les réponses acceptées qu'à la correction.

Étape 5 : Importer un fichier avec le type « Réponse courte » : les colonnes Réponse A à F deviennent les réponses acceptées, la colonne des bonnes réponses est ignorée.

## Exporter et importer les questions (Excel, CSV, JSON)

Étape 1 : createur@ → un quiz, même publié → « Exporter » → Excel, puis CSV, puis JSON : trois fichiers questions-titre-du-quiz se téléchargent.

Étape 2 : Un nouveau brouillon → « Importer (Excel, CSV, JSON) » → choisir le fichier JSON : toutes les questions sont prêtes, avec les bonnes réponses, le code et les secondes.
Refaire avec le fichier Excel et le fichier CSV : même résultat.

Étape 3 : « Le modèle à remplir » → JSON : un exemple avec un QCM, un QCM multiple, un Vrai/Faux et une réponse courte.

Étape 4 : Un JSON abîmé (une virgule en trop) : message « Fichier JSON illisible ». Une question avec 7 réponses : « 6 réponses au plus », les autres questions restent importables.

## Numérique

Étape 1 : createur@ → un brouillon → « Ajouter une question » → type « Numérique ». Valeur attendue 3,14, marge 0,01, enregistrer.
La carte affiche « 3,14 (± 0,01) ». Une valeur qui n'est pas un nombre, ou une marge négative, est refusée.

Étape 2 : Publier, jouer sur téléphone : le clavier propose les chiffres. 3,1416 ou 3.15 : juste. 3,16 : faux. « trois » : faux.

Étape 3 : Le résultat montre « Votre réponse » et « Réponse attendue : 3,14 (± 0,01) ».

Étape 4 : En direct, la valeur n'apparaît sur l'écran projeté qu'à la correction, avec le nombre d'élèves qui l'ont trouvée.

Étape 5 : Importer une ligne Numérique (valeur dans Réponse A, colonne Marge), puis exporter le quiz et le réimporter : la marge est gardée.

## Remettre dans l'ordre

Étape 1 : createur@ → un brouillon → « Ajouter une question » → type « Remettre dans l'ordre ». Écrire git add, git commit, git push. Les flèches changent l'ordre.

Étape 2 : Publier, jouer sur téléphone : les éléments arrivent mélangés. Les glisser au doigt (ou avec les flèches), puis « Valider cet ordre ».
Recharger la page pendant la question : le mélange ne change pas.

Étape 3 : Le résultat montre « Votre ordre », chaque élément vert s'il est à sa place, sinon sa bonne place, puis le bon ordre.

Étape 4 : En direct, l'écran projeté montre les éléments mélangés, puis le bon ordre et le nombre d'élèves qui l'ont trouvé.

Étape 5 : Importer une ligne Ordre (éléments dans Réponse A, B, C…), exporter puis réimporter : l'ordre est gardé.

## Texte à trous

Étape 1 : createur@ → un brouillon → « Ajouter une question » → type « Texte à trous ». Écrire : Le patron [Strategy] délègue au [Context|Contexte].
Le compteur indique 2 trous. Sans crochets, l'enregistrement est refusé. « Modifier » remet les crochets.

Étape 2 : Jouer sur téléphone : le texte s'affiche avec un champ par trou. Entrée passe au trou suivant. strategy et contexte : juste.

Étape 3 : Le résultat montre chaque mot tapé, vert s'il est bon, sinon « attendu : … ».

Étape 4 : En direct, l'écran projeté montre le texte avec ___, puis les mots attendus et combien d'élèves ont trouvé chacun.

## Sondage

Étape 1 : Ajouter une question « Sondage » avec 3 choix (aucun à cocher).

Étape 2 : Jouer : le message « Sondage : pas de bonne réponse » s'affiche. Le résultat compte les bonnes réponses sur 4 et non 5, avec une pastille « Sondage ».

Étape 3 : En direct, la correction montre la répartition des réponses, sans juste ni faux, et l'élève voit « Merci pour votre avis ».

Étape 4 : Exporter en Excel puis réimporter : les trous gardent leurs crochets, le sondage ses choix.

## Session : cartes des élèves et déroulé piloté

Étape 1 : Sessions en direct → Déroulé : trois choix. « Chacun à son rythme », « En direct, automatique », « En direct, vous pilotez ».

Étape 2 : Salle d'attente : la croix « Retirer » est à gauche de l'avatar ; une réaction envoyée par un élève (à droite) ne la cache plus.

Étape 3 : Test lancé : une carte par élève avec son avatar, son score, sa barre de progression et sa question (« Question 3 / 5 » à son rythme).
Ceux qui ont fini passent en haut, les exclus en bas. Quand un élève répond, sa carte affiche « Juste » ou « Faux » pendant 3 secondes (« A voté » pour un sondage).

Étape 4 : En direct, la question en cours est tout en haut de l'écran du professeur, au-dessus des cartes.

Étape 5 : « En direct, vous pilotez » : après la question, la correction reste affichée. « Afficher le classement », puis « Question suivante » : rien n'avance tout seul.

## Mode piloté : sans chrono, la classe entière d'abord

Étape 1 : Lancer une session « En direct, vous pilotez » avec trois élèves. Le QR code et le code disparaissent : la question prend toute la largeur, les élèves sont classés dessous.

Étape 2 : Aucun chrono, ni chez le professeur ni sur les téléphones, pas de bouton « +10 s ». Deux élèves répondent : la question reste affichée (« 2 / 3 ont répondu »), même après une longue attente.

Étape 3 : Le troisième répond : la correction s'affiche partout. « Afficher la réponse » la montre aussi sans attendre.

Étape 4 : Cartes : le plus grand score est toujours en haut, avec son rang (1, 2, 3). Quand un élève en dépasse un autre, les cartes glissent à leur nouvelle place. A score égal, celui qui a fini passe devant.

Étape 5 : Barre de chaque élève : vert à gauche pour les bonnes réponses, rouge à droite pour les fausses. Plus de fautes que de bonnes réponses : le rouge est plus long.

Étape 6 : « Projeter en plein écran » : la question, les boutons pour piloter et les cartes passent en plein écran ; le professeur pilote depuis cet écran.

Étape 7 : Quand toute la classe a répondu, la correction s'affiche avec « Tout le monde a répondu : vous pouvez passer à la suite. » Le bouton « Question suivante » passe directement à la question d'après ; « Afficher le classement » reste possible.

## Salle, reprise, images, import HTML

Étape 1 : Salle d'attente → « Changer le déroulé » : les trois choix, modifiables jusqu'au lancement, sans revenir en arrière.

Étape 2 : Lancer le test, puis essayer de rejoindre avec un nouveau téléphone : « Le test a déjà commencé ». « Accepter les retardataires » rouvre les entrées, « Fermer les entrées » les referme.

Étape 3 : Pendant le test, un élève dont le téléphone s'éteint (point gris) ou qui est exclu : « Autoriser à reprendre » sur sa carte. Il rouvre le lien : pas d'écart compté, il reprend où il en était.

Étape 4 : Éditeur → Code ou image → « Envoyer une image depuis l'appareil » : une photo de plusieurs Mo est réduite (moins de 1 Mo) et s'affiche dans la question. Un fichier qui n'est pas une image est refusé.

Étape 5 : Sur un téléphone, une question avec du code long : le code passe à la ligne, plus besoin de glisser de gauche à droite. Les cartes de réponse sont plus compactes.

Étape 6 : Exporter → « HTML (à imprimer) », puis Importer ce fichier : les questions reviennent. Une page HTML enregistrée depuis Word avec le même tableau s'importe aussi.

## Quiz écrit en arabe (interface en français)

Étape 1 : Importer « Questions test arabe.xlsx » : 16 questions prêtes, tous les types.

Étape 2 : Jouer sur téléphone : chaque énoncé, réponse et explication en arabe s'affiche de droite à gauche, aligné à droite ; le code et le français restent de gauche à droite.

Étape 3 : Réponse courte « ما هي عاصمة المغرب؟ » : الرباط, الرِّباط (avec voyelles) ou الرباط؟ sont justes. « ألف » accepte إلف ou الف.

Étape 4 : Numérique : ٣٢ (chiffres arabes) et ٣٫١٤ (virgule arabe) sont lus comme 32 et 3,14.

Étape 5 : Texte à trous : القاهره est accepté pour القاهرة (ta marbuta).

## Guide du professeur et catégories homonymes

Étape 1 : Espace professeur → « Guide du professeur » : une partie par type de question (ce que fait l'élève, les étapes dans le compte, bon à savoir).

Étape 2 : Chaque partie a « Exemple à télécharger » en Excel, CSV, HTML et JSON ; « tous les types » en haut. Chaque fichier s'importe tel quel dans un quiz (2 questions par type, 16 pour tous les types).

Étape 3 : Une catégorie commune « Cybersécurité » et une catégorie « cybersécurité » d'un professeur : sur l'accueil, le filtre Catégorie ne montre qu'une seule « Cybersécurité », et elle affiche les quiz des deux.

## Page d'accueil, à propos et pages légales

Étape 1 : Accueil : sous les quiz, trois blocs : « Pour les professeurs » (6 atouts, boutons Créer un compte professeur et Rejoindre une session), « Comment ça marche » (3 étapes), « Qui est derrière le site » (photo, réseaux, En savoir plus).

Étape 2 : /a-propos : photo (ou les initiales si client/public/images/saleh.jpg est absent), présentation, réseaux, bouton WhatsApp. Le titre de l'onglet est « À propos · Quiz ».

Étape 3 : /confidentialite et /conditions s'ouvrent, aussi depuis le pied de page (colonne « Le site »).

Étape 4 : Pied de page : les 4 réseaux s'ouvrent dans un nouvel onglet ; sur téléphone, les colonnes passent sur deux lignes.

Étape 5 : /robots.txt et /sitemap.xml répondent en production.

## Mode piloté : chrono réglable

Étape 1 : Lancer une session « En direct, vous pilotez » : le choix « Chrono de chaque question » apparaît, 10 s par défaut (ou Sans chrono, 15 s ... 120 s).

Étape 2 : Test lancé : le chrono de 10 s défile chez le professeur et sur les téléphones, quelle que soit la durée prévue dans le quiz. « +10 s » ajoute 10 secondes à la question en cours.

Étape 3 : A la fin du chrono, la correction s'affiche et reste : le professeur passe à la suite.

Étape 4 : Pendant le test, changer le chrono (par exemple 30 s) : la question en cours garde le sien, la suivante prend 30 s. « Sans chrono » : la question attend toute la classe, sans « +10 s ».

## Accueil dynamique, menu téléphone, WhatsApp

Étape 1 : Ordinateur : « Accueil » dans le menu du haut. Les cartes apparaissent en glissant ; au survol, une lueur suit la souris.

Étape 2 : Téléphone : le bouton menu en haut à gauche ouvre le menu latéral (Accueil, Les quiz, Classements, À propos, Rejoindre, compte, Contact). Échap ou le voile le ferment.

Étape 3 : Le bouton WhatsApp reste en bas à droite sur les pages publiques, caché pendant une partie.

Étape 4 : En bas d'une page, toucher « Contact » ou « Confidentialité » : la nouvelle page s'ouvre en haut (Contact descend ensuite jusqu'au bloc contact).

Étape 5 : Logos des réseaux : TikTok, Instagram, LinkedIn, Facebook, WhatsApp.

Étape 6 : En développement, un cadre pointillé « Emplacement d'annonce » marque où iront les annonces ; en production sans ADSENSE_CLIENT, rien ne s'affiche.

## Menu des parties de l'accueil, annonces du site, pagination

Étape 1 : Ordinateur : sous l'en-tête, la barre du menu (Accueil, Les quiz, Fonctionnalités, Comment ça marche, Classements, À propos, Rejoindre une session) reste en haut de l'écran quand on descend. Un clic sur Les quiz, Fonctionnalités ou Comment ça marche descend jusqu'à la partie ; la partie à l'écran est allumée dans la barre.

Étape 2 : Téléphone : les mêmes liens sont dans le menu latéral.

Étape 3 : Administration, Annonces : créer une annonce (titre, texte, lien, bouton, image), l'aperçu suit la saisie. Elle apparaît sur l'accueil dans la bande « À la une » ; plusieurs annonces défilent toutes seules. Masquer : elle disparaît du site.

Étape 4 : Sans régie configurée, les emplacements d'annonce des pages publiques montrent une des annonces actives.

Étape 5 : Un lien javascript:, http:// ou //autre-site est refusé.

Étape 6 : Catalogue avec plus de 12 quiz : « Suivante » charge la page 2 sans remonter en haut ; les boutons restent sous le doigt.

Étape 7 : Lien GitHub dans les réseaux (pied de page, À propos, menu latéral).

## Arriver après le lancement, rattrapage, écran éteint, interface de pilotage

Étape 1 : Test lancé : l'interface change. En haut, le code reste affiché (avec QR code et lien à copier). En bas, la barre de commandes : bouton principal (Afficher la réponse, Question suivante), +10 s, Pause, Chrono, Plein écran, Entrée sur demande ou libre, Terminer. Raccourcis : Espace (suite), P (pause), + (10 s), F (plein écran).

Étape 2 : Un élève entre le code après le lancement : « Demander à rejoindre ». Il attend ; le professeur voit un bandeau « 1 élève demande à rejoindre » avec Accepter et Refuser (et Tout accepter s'il y en a plusieurs). Refusé : l'élève voit le refus.

Étape 3 : En direct, l'élève accepté rattrape d'abord les questions déjà passées, chacune avec le chrono choisi par le professeur ; un bandeau lui dit combien il en reste ; « Juste +140 » s'affiche après chaque réponse. Sa carte chez le professeur indique « Rattrape : encore N questions ». Pendant une pause de la classe, il continue de rattraper. Arrivé à la question de la classe, il la suit comme les autres.

Étape 4 : En direct, un élève qui a répondu et attend la suite éteint son téléphone ou change d'application : aucune alerte, aucune exclusion. Pendant une question ouverte, l'anti-triche fonctionne comme avant.

Étape 5 : Sur téléphone, pendant la session, l'écran ne se met plus en veille tout seul.

## Sécurité, photo, menu

Étape 1 : Administration, Sécurité : 4 chiffres des dernières 24 h (connexions échouées, limites atteintes, accès refusés, sondes), les adresses les plus actives sur 7 jours, la liste des événements avec un filtre.

Étape 2 : Ouvrir /.env ou /wp-login.php : 404, et une ligne Sonde apparaît. Un mauvais mot de passe : une ligne Connexion échouée avec l'adresse masquée (seulement le début de l'adresse), jamais le mot de passe.

Étape 3 : Page À propos : un clic sur la photo l'agrandit en plein écran ; Échap, la croix ou un clic à côté la referment.

Étape 4 : La barre du menu n'affiche plus À propos (il reste dans le pied de page et le menu du téléphone).

## Retouches : connexion, annonces, chrono en minutes, contact, reconnexion

Étape 1 : Sans être connecté, l'en-tête affiche l'icône du compte avec le mot « Se connecter » à côté (aussi sur téléphone). Le clic mène à la page de connexion.

Étape 2 : La barre du menu affiche Annonces juste après Accueil. La page /annonces liste toutes les annonces actives ; sans annonce, un message « Aucune annonce pour le moment ».

Étape 3 : Éditeur de quiz : le temps d'une question se choisit dans une liste (5 s, 10 s, … 45 s, 1 min, 1 min 30 s, 2 min, 3 min, 4 min, 5 min), sur la carte de la question et dans le formulaire. Un ancien temps hors liste (25 s) reste affiché et choisi. Le chrono du jeu et du pilotage affiche « 1 min 30 s » au lieu de « 90 s ».

Étape 4 : À propos, Me contacter : bouton contact@yummadev.com (ouvre la messagerie) puis WhatsApp. Confidentialité et Conditions citent aussi l'adresse e-mail. Les e-mails envoyés par le site portent en bas « YümmaDev Quiz · adresse du site · contact@yummadev.com ».

Étape 5 : Pendant une partie ou une session, couper le Wi-Fi : un bandeau « Connexion perdue. Reconnexion en cours… » apparaît en bas. Rallumer le Wi-Fi : « Connexion rétablie » s'affiche 3 secondes et la partie reprend là où elle en était, sans recharger la page.

## Barème : points par question, réglage pour toutes, note sur 20

Étape 1 : Éditeur de quiz : chaque carte de question montre son temps et ses points (1 par défaut). Taper 1,5 dans les points puis Entrée : la question vaut 1,5 point. Un sondage affiche « Hors note ». Sous le titre Questions : « Barème : N points », la somme des points.

Étape 2 : Modifier une question : le champ Points est à côté du temps. 0,1 ou 150 sont refusés avec un message ; 2,25 est accepté.

Étape 3 : « Pour toutes les questions » : choisir 1 min et 2 points, Appliquer, confirmer : toutes les questions passent à 1 min et 2 points. Avec seulement les points, le temps de chaque question ne change pas.

Étape 4 : Jouer le quiz : la fin de partie affiche la note, par exemple « note 6 / 10 pts · 12 / 20 ». Le score du jeu (points de rapidité) ne change pas.

Étape 5 : Examen et session : la carte de chaque élève chez le professeur montre la note sur 20 ; l'export CSV ou Excel a deux colonnes de plus, Points et Note /20.

Étape 6 : Import Excel ou CSV : une colonne Points (1,5 accepté) est lue ; vide, la question vaut 1 point. L'export des questions écrit cette colonne, et le fichier se réimporte tel quel.

## Devoir à la maison

Étape 1 : Sessions en direct, Lancer une session : Où ? Devoir à la maison. Le déroulé disparaît (chacun à son rythme). Date limite proposée : dans une semaine à 23:59. Cocher « Sans date limite » désactive la date. Le bouton devient « Donner le devoir ».

Étape 2 : Page du devoir chez le professeur : le code, le lien à copier et le QR code ; « À rendre avant le … » ; la liste des élèves (Pas commencé, En cours, Rendu le …) avec la note sur 20 une fois rendu ; les compteurs rendus, en cours, entrés. Pas de salle d'attente, pas de bouton Lancer.

Étape 3 : Élève : entrer le code. L'écran annonce « Devoir à la maison, à faire avant le … », le nombre de questions et la durée ; le bouton est « Commencer le devoir » et le test commence tout de suite, sans attendre le professeur.

Étape 4 : Le professeur ferme sa page pendant plus de 2 minutes : le devoir reste ouvert (une session en classe, elle, se fermerait).

Étape 5 : Date limite passée : un nouvel élève voit « La date limite de ce devoir est passée » et ne peut pas entrer ; un élève en plein test voit « La date limite du devoir est passée », ses réponses déjà envoyées sont gardées. Chez le professeur, le bandeau devient rouge : « Date limite passée ».

Étape 6 : Prolonger : « Prolonger » sur le bandeau change la date pour toute la classe (ou la retire avec « Sans date limite »). « Prolonger pour Yanis » dans la liste : seul Yanis peut continuer ; sa ligne affiche « Prolongé pour lui jusqu'au … » ; « Comme la classe » retire sa prolongation.

Étape 7 : Fermer le devoir : confirmation, puis les résultats (podium, liste, export avec la note).

## Mode essai du professeur

Étape 1 : Éditeur de quiz (même un brouillon ou un examen) : bouton « Essayer le quiz ». La partie s'ouvre avec le bandeau « Mode essai : rien n'est compté » et un lien Retour à l'éditeur.

Étape 2 : Un examen s'essaie sans plein écran ni surveillance, et la correction s'affiche après chaque réponse.

Étape 3 : Fin de l'essai : la note, la correction complète, les boutons « Retour à l'éditeur » et « Essayer encore » ; ni lien de partage, ni classement, ni annonce.

Étape 4 : Rapports et statistiques du quiz : l'essai n'apparaît pas. Administration, Statistiques : non plus.

Étape 5 : Sessions en direct, Lancer une session : après avoir choisi le quiz, le lien « Essayer ce quiz d'abord » ouvre un essai.

Étape 6 : Un élève ou un visiteur ne peut pas lancer d'essai (403 ou 401) ; un professeur ne peut pas essayer le quiz d'un autre (404).

## Import Moodle XML

Étape 1 : Éditeur de quiz, « Importer (Excel, CSV, JSON, Moodle) » : l'aide explique comment exporter depuis Moodle ; le lien « Un exemple de fichier Moodle XML » télécharge un fichier d'essai.

Étape 2 : Choisir ce fichier .xml : l'aperçu montre 5 questions prêtes (QCM, QCM multiple, Vrai/Faux, Réponse courte, Numérique) et une ligne rouge « type Moodle composition pas encore pris en charge ». La catégorie Moodle n'est pas comptée comme une question.

Étape 3 : Importer : la question OSI vaut 2 points et garde son explication ; le QCM multiple vaut 1,5 point ; la question numérique garde son bloc de code (curl) dans l'extrait de code ; les accents et apostrophes du HTML de Moodle sont propres.

Étape 4 : Un fichier .xml qui ne vient pas de Moodle : message « Fichier XML illisible : exportez les questions depuis Moodle au Format Moodle XML ».

## Classes

Étape 1 : Espace professeur, « Mes classes » : créer « ISIR 2026 ». La carte montre le code (8 caractères) ; « Ouvrir la classe ».

Étape 2 : Rejoindre la classe : le code, le lien à copier ; « Changer le code » (l'ancien ne marche plus) ; « Fermer les invitations » puis « Ouvrir les invitations ».

Étape 3 : Ajouter un élève : prénom, nom, e-mail, Ajouter. Un compte est créé (pseudo amina_b), l'élève apparaît « En attente » ; il reçoit un e-mail de noreply@yummadev.com avec un lien /bienvenue pour choisir son mot de passe. Après l'avoir choisi, il se connecte et apparaît « Activé ».

Étape 4 : Importer une liste : télécharger « Le modèle à remplir » (CSV), le compléter, le choisir. L'aperçu montre les élèves prêts et les lignes à corriger en rouge (prénom manquant, e-mail invalide, doublon). « Inscrire N élèves » : un bilan (comptes créés, élèves existants ajoutés et prévenus, déjà dans la classe).

Étape 5 : « Renvoyer le lien » pour un compte en attente : un nouvel e-mail part. La corbeille retire l'élève de la classe (son compte reste).

Étape 6 : Élève connecté : ouvrir /classe/CODE, « Rejoindre la classe » ; « Mes classes » l'affiche avec le nom du professeur ; « Quitter la classe ». Sans être connecté, la page propose Se connecter ou Créer un compte et revient ensuite. Un compte professeur voit qu'il ne peut pas rejoindre comme élève.

## Devoirs et notes de classe

Étape 1 : Une classe, « Donner un devoir » : la page Sessions s'ouvre avec Devoir à la maison et « Pour qui ? » sur cette classe. Choisir le quiz, la date limite, « Donner le devoir ».

Étape 2 : Le suivi du devoir affiche « Devoir de la classe … » (pas de code ni de QR code) et une ligne par élève de la classe, « Pas commencé ». « Prolonger pour … » marche même pour un élève qui n'a pas commencé.

Étape 3 : Élève connecté, « Mes devoirs » (avec un compteur dans le menu) : le devoir « À faire » avec sa date limite ; « Faire le devoir » ouvre la salle et le test commence tout de suite, sans taper de code ni de nom. Une fois fini : « Rendu », avec la note sur 20.

Étape 4 : Quelqu'un qui a le code mais n'est pas dans la classe ne peut pas entrer (message : réservé à la classe).

Étape 5 : La page de la classe montre le « Tableau de notes » : un élève par ligne, un devoir par colonne, la moyenne ; « Exporter (Excel) » télécharge un CSV.

Étape 6 : Un examen : « Ou inscrire toute une classe… » inscrit d'un coup les élèves de la classe, qui reçoivent un e-mail.

## Messages et avis de classe

Étape 1 : Une classe, « Prévenir la classe » : titre « Test blanc vendredi », texte sur deux lignes, cocher l'e-mail, Publier. Chaque élève reçoit un e-mail ; l'avis apparaît sous le formulaire, avec une corbeille.

Étape 2 : Élève : le menu « Mes classes » a un compteur ; la page montre « Avis de vos professeurs », le nouveau mis en avant ; au retour, le compteur est à zéro.

Étape 3 : Élève, « Messages » : « Écrire à… » ne propose que les professeurs de ses classes. Écrire, Entrée pour envoyer (Maj+Entrée pour aller à la ligne).

Étape 4 : Professeur : « Messages » a un compteur ; la conversation est en gras ; l'ouvrir met le compteur à zéro ; répondre. L'élève voit la réponse (rafraîchie toute seule toutes les 10 s), et « lu » sous ses messages lus.

Étape 5 : Un seul e-mail « Nouveau message de … » même si l'élève envoie trois messages d'affilée (tant qu'ils ne sont pas lus).

Étape 6 : Professeur : « Écrire à… » propose aussi l'administration. L'administrateur voit le message et répond.

Étape 7 : Sur téléphone : la liste des conversations, puis la conversation en plein écran avec une flèche de retour.

## Annonces : j'aime, je n'aime pas, commentaires

Étape 1 : Page Annonces sans être connecté : sous chaque annonce, les compteurs (j'aime, je n'aime pas, commentaires). Cliquer sur j'aime mène à la connexion, puis on revient sur les annonces.

Étape 2 : Connecté : j'aime (le bouton devient vert, le compteur monte) ; cliquer de nouveau retire la réaction ; je n'aime pas remplace j'aime.

Étape 3 : « commentaires » ouvre la liste et le champ ; publier un commentaire ; une corbeille apparaît sur le sien seulement. Un professeur ou l'administration a un badge à côté de son nom.

Étape 4 : Administrateur : une corbeille sur tous les commentaires (modération).

## Espace élève

Étape 1 : Un joueur se connecte : il arrive dans son espace (Tableau de bord), pas sur l'accueil du site. S'il venait d'un lien précis (invitation à une classe), il y retourne.

Étape 2 : Il rejoint une classe avec le code : il devient élève. En bas de la barre latérale : « Élève · ISIR 2026 » au lieu de « Joueur » ; « Mon compte » affiche le même rôle. Le menu « Ma classe » montre sa classe et son professeur, avec « Écrire au professeur ».

Étape 3 : Un élève n'a qu'une classe : avec le code d'une autre classe, le message dit qu'il est déjà dans « ISIR 2026 » et qu'il doit demander à son professeur de le retirer. Il n'y a plus de bouton « Quitter la classe ».

Étape 4 : Un élève ne voit plus « Compte professeur » (ni dans son espace, ni dans le pied de page) ; la page /devenir-professeur lui explique que l'administration désigne les professeurs.

Étape 5 : Le professeur retire l'élève de sa classe : il redevient « Joueur », et peut rejoindre une autre classe. Un élève déjà dans une classe, importé dans une autre, apparaît en erreur dans le bilan de l'import.

Étape 6 : L'administrateur le nomme professeur (Utilisateurs) : il sort de sa classe et arrive dans l'espace professeur.

## Annonces et avis sans compte (v2.4.0)

Étape 1 : Accueil, en navigation privée : une seule annonce, dans la bande « À la une » en haut ; plus d'annonce avant « Fonctionnalités ».

Étape 2 : Page Annonces, sans compte : j'aime, puis recharger la page : la réaction est toujours là. Je n'aime pas : les compteurs changent. Une autre fenêtre privée ne voit pas cette réaction comme la sienne.

Étape 3 : Commenter sans compte, avec un nom puis sans nom : « Visiteur » et le badge « Sans compte ». Un texte avec www.exemple.com est refusé. La corbeille n'apparaît que sur ses propres commentaires.

Étape 4 : Section Avis de l'accueil (lien « Avis » dans le menu) : la note moyenne et les derniers avis. « Donner mon avis » : 1 à 5 étoiles, un nom facultatif, le texte. Le quatrième avis dans l'heure est refusé.

## Barre d'onglets, annonces information, avis publiés tout de suite (v2.5.0)

Étape 1 : Ordinateur : descendre tout en bas de l'accueil, cliquer « Accueil » dans le menu : la page remonte en haut.

Étape 2 : Téléphone (Android et iPhone) : la barre en bas avec Accueil, Quiz, Rejoindre (le bouton rond), Annonces, Connexion ou Mon espace. L'onglet de la page est en vert citron. Sur iPhone, la barre ne passe pas sous la barre du bas de l'écran. Le bouton WhatsApp est au-dessus de la barre.

Étape 3 : Tablette (iPad) : la barre flotte au centre, avec des coins arrondis ; le menu du haut est remplacé par le bouton du menu latéral.

Étape 4 : Pendant une partie (/partie/...), la barre disparaît ; elle revient sur le résultat.

Étape 5 : Admin, Annonces : couper « Permettre j'aime et commentaires » : la liste montre « Information seulement », et la page Annonces n'a plus de boutons sous cette annonce.

Étape 6 : Envoyer un avis : il apparaît tout de suite sur l'accueil. Admin, Avis : il est dans « Nouveaux » avec un compteur dans le menu. « Garder » le fait sortir des nouveaux ; « Retirer de l'accueil » le cache ; « Remettre sur l'accueil » le fait revenir.

## Profils des professeurs et abonnements

Étape 1 : Professeur, « Profil public » : remplir la présentation, la matière, l'établissement et un contact. « Voir ma page » ouvre /prof/son_pseudo avec « Modifier mon profil » au lieu de « S'abonner ».

Étape 2 : Menu « Professeurs » : la liste, la recherche (nom, matière, établissement) et le filtre par matière. Un professeur sans présentation ni quiz public n'y est pas.

Étape 3 : Sur une carte de quiz et sur la fiche d'un quiz, le nom du professeur mène à sa page.

Étape 4 : Sans compte, « S'abonner » mène à la connexion, puis revient sur la page du professeur. Connecté : « Abonné », le compteur monte, et l'interrupteur « Un e-mail à chaque nouveau quiz ».

Étape 5 : Joueur, « Abonnements » : le fil des derniers quiz de ses professeurs, l'interrupteur E-mail et « Ne plus suivre ».

Étape 6 : Le professeur publie un nouveau quiz (après validation) : l'abonné reçoit l'e-mail avec le lien du quiz ; celui qui a coupé les e-mails ne reçoit rien.

Étape 7 : Profil public décoché : la page du professeur répond « introuvable » et il disparaît de la liste.

## Cours, et le retour qui ramène où l'on était

Étape 1 : Menu « Cours » : trois onglets, Cours, Modules et Professeurs. L'ancienne adresse /professeurs ouvre l'onglet Professeurs.

Étape 2 : Onglet Cours : chercher par titre, module ou professeur ; filtrer par module et par niveau. L'adresse change à chaque filtre.

Étape 3 : Onglet Modules : chaque module montre le nombre de cours et de professeurs ; un clic ouvre les cours de ce module.

Étape 4 : Page d'un cours : module, titre, professeur, niveau, sommaire à droite (au-dessus sur téléphone), contenu mis en forme, quiz « S'entraîner » avec « Jouer ».

Étape 5 : Professeur, « Mes cours » puis « Nouveau cours » : « Partir d'un modèle », l'onglet Aperçu, une image, cocher des quiz publiés. « Enregistrer le brouillon » : le cours n'est visible que de lui. « Publier » : il apparaît dans Cours, sur sa page de professeur, et ses abonnés reçoivent un e-mail (une seule fois, pas à chaque correction).

Étape 6 : Administrateur, sur la page d'un cours : « Masquer (administration) » ; le cours disparaît pour tous, et le professeur voit « Masqué par l'administration ».

Étape 7 : Le retour : descendre dans les quiz de l'accueil, ouvrir le nom d'un professeur, puis la flèche « Accueil » (ou le bouton retour du téléphone) : on revient au même endroit de l'accueil. Même chose depuis une recherche de cours filtrée : on retrouve les mêmes filtres.

Étape 8 : Téléphone : la barre du bas montre Cours à la place d'Annonces (Annonces reste dans le menu).

## Recommandations, professeurs recommandés, quiz privés

Étape 1 : Connecté, sur la page d'un professeur : « Recommander », 10 caractères au moins. La recommandation apparaît avec son pseudo, et « Modifier » et « Retirer » sous la sienne. Sur sa propre page, le professeur n'a pas le formulaire, mais « Masquer de ma page ». L'administrateur a « Supprimer (administration) ».

Étape 2 : Accueil, après les quiz : « Professeurs recommandés ». Un joueur qui a joué des quiz d'une catégorie voit d'abord le professeur de cette catégorie, avec « Enseigne ce que vous jouez » ; un professeur déjà suivi n'y est plus.

Étape 3 : Professeur, un quiz publié : la carte « Quiz public » et « Rendre privé ». Le quiz disparaît du catalogue, des classements et de sa page ; « Privé » s'affiche dans Mes quiz ; une session se lance toujours dessus. « Rendre public » le remet tout de suite.

Étape 4 : Un examen fermé : « Rendre public » crée une copie envoyée à la validation (l'examen et ses notes ne changent pas). Une fois validée, ses abonnés reçoivent l'e-mail. Ensuite le bouton devient « Sa version publique ».

Étape 5 : Le menu du haut, en descendant sur l'accueil : il a un fond plein, le texte de la page ne transparaît plus derrière les liens.

