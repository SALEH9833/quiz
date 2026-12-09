# Recette : tester l'application à la main

À faire avant chaque mise en ligne. Les tests automatiques (`npm test`) vérifient l'API ; cette liste vérifie **ce que voit l'utilisateur**.

## Préparer

```bash
npm run semer -- --effacer   # remplit la base de DÉVELOPPEMENT (jamais celle des tests)
npm run dev:serveur          # terminal 1
npm run dev:client           # terminal 2
```

Ouvrir **http://localhost:5173**. Mot de passe de tous les comptes : `demo-quiz-2026`.

| E-mail | Pseudo | Rôle | Particularité |
| --- | --- | --- | --- |
| admin@exemple.com | saleh_admin | Admin | |
| createur@exemple.com | prof_amine | Créateur | 10 quiz dans tous les statuts |
| yasmine@exemple.com | yasmine | Joueur | |
| karim@exemple.com | karim_dev | Joueur | |
| lina@exemple.com | lina | Joueur | |
| omar@exemple.com | omar99 | Joueur | 1 score retiré du classement |
| suspendu@exemple.com | compte_suspendu | Joueur | **Désactivé** : la connexion doit échouer |

Astuce : une **fenêtre de navigation privée** par compte, pour en avoir plusieurs connectés en même temps.

---

## 1. Invité (non connecté)

- [ ] Le catalogue affiche **6 quiz** (pas le brouillon, le soumis, le refusé ni l'archivé)
- [ ] Filtres catégorie et niveau, recherche (« javascript », « JAVASCRIPT ») ; l'URL change
- [ ] Bouton Retour du navigateur : le filtre précédent revient
- [ ] Recherche sans résultat → « Effacer les filtres »
- [ ] Fiche d'un quiz : infos + classement, **aucune question visible**
- [ ] `/quiz/n-importe-quoi` → « Quiz introuvable »
- [ ] Jouer en invité : l'avertissement « pas au classement » s'affiche
- [ ] Partie complète : chrono, bandeau de correction, QCM multiple (cocher + Valider)
- [ ] Laisser le temps s'écouler sur une question → « Temps écoulé : pas de réponse »
- [ ] **F5 en pleine partie** → même question, le chrono ne repart pas de zéro
- [ ] Résultat : score, correction, bouton Copier ; le lien de partage s'ouvre dans une autre fenêtre privée
- [ ] Ouvrir l'adresse `/partie/…` dans une autre fenêtre → « Partie introuvable » (anti-IDOR)
- [ ] `/profil`, `/createur`, `/admin` → redirection vers la connexion
- [ ] Classement général : `compte_suspendu` **n'y est pas**

## 2. Comptes

- [ ] Inscription : pseudo trop court, e-mail invalide, mots de passe différents → messages clairs
- [ ] Inscription avec le pseudo `lina` → « déjà utilisé »
- [ ] Depuis un quiz, « Se connecter » → après connexion, retour **sur le quiz**
- [ ] `suspendu@exemple.com` → « E-mail ou mot de passe incorrect »
- [ ] Mauvais mot de passe → même message (on ne dit pas si l'e-mail existe)
- [ ] `/connexion?retour=//google.com` → après connexion, on reste sur le site
- [ ] Profil : historique des parties, lien « Correction »
- [ ] Changer de pseudo → l'en-tête change tout de suite
- [ ] Avatar en `http://…` → refusé ; en `https://…` → affiché
- [ ] Changer l'e-mail avec un faux mot de passe actuel → refusé
- [ ] Changer le mot de passe, se déconnecter, se reconnecter avec le nouveau
- [ ] Jouer connecté → la partie apparaît dans l'historique et au classement du quiz

## 3. Créateur (`createur@exemple.com`)

- [ ] Mes quiz : 10 quiz, statuts en couleur, motif du refus de « Suites numériques »
- [ ] Nouveau quiz → éditeur ; « Soumettre » grisé, « Encore 5 questions… »
- [ ] QCM multiple avec une seule bonne réponse cochée → message avant l'envoi
- [ ] Vrai/Faux : textes fixes, on choisit seulement la bonne
- [ ] Ajouter 5 questions (avec du code et une explication), réordonner ↑ ↓, modifier, supprimer
- [ ] Soumettre → lecture seule, « En attente de validation »
- [ ] « Suites numériques » (refusé) : modifier le titre → redevient Brouillon → soumettre
- [ ] Statistiques d'un quiz publié : chiffres + taux de réussite par question
- [ ] En joueur (`lina`), `/createur` → « Accès réservé »

## 4. Administration (`admin@exemple.com`)

- [ ] Tableau de bord : bandeau « quiz en attente de validation »
- [ ] Relire « Git au quotidien » : bonnes réponses visibles
- [ ] Refuser sans motif → impossible ; avec motif → le créateur le voit dans « Mes quiz »
- [ ] Valider → apparaît dans le catalogue public
- [ ] Dépublier → disparaît du catalogue ; archiver un autre quiz
- [ ] Utilisateurs : recherche « ya », filtre par rôle
- [ ] Passer `lina` en Créateur → dans sa fenêtre, « Mes quiz » apparaît après rechargement
- [ ] Désactiver `karim_dev` → dans sa fenêtre, après rechargement, il est déconnecté ; il sort du classement
- [ ] Ta propre ligne : rôle et bouton verrouillés
- [ ] Catégories : en ajouter une, la supprimer ; supprimer « JavaScript » → refusé (utilisée)
- [ ] Scores : la partie suspecte d'`omar99` (6 s) est grisée ; la réintégrer puis la retirer

## 5. Partout

- [ ] Thème sombre (réglage de Windows) : tout reste lisible
- [ ] Largeur mobile (F12 → icône téléphone) : menus et tableaux utilisables
- [ ] Console du navigateur (F12) : **aucune erreur rouge** pendant tout le parcours
- [ ] Couper le serveur (Ctrl+C) puis changer de page : « Le serveur ne répond pas », avec « Réessayer », pas de page blanche

## Bugs trouvés

| Où | Étapes pour reproduire | Attendu | Obtenu |
| --- | --- | --- | --- |
| | | | |

## Mode examen

Compte de démo : un examen « Contrôle : les bases de JavaScript » est déjà ouvert pour yasmine (à passer), karim_dev (rendu) et lina (exclue).

1. **createur@exemple.com** → Examens → l'examen : 3 élèves, l'écart de lina est signalé (« a changé d'onglet »).
2. **yasmine@exemple.com** → Mes examens → Passer l'examen → cocher les règles → Commencer : la page passe en plein écran.
3. Pendant l'examen, appuyer sur Échap (ou changer d'onglet) : yasmine est exclue tout de suite.
4. Retour au compte du professeur : yasmine est « Exclu » avec l'heure de l'écart → « Autoriser une nouvelle tentative ».
5. yasmine recommence et va jusqu'au bout : « Examen terminé », score sans correction ; le professeur voit la copie rendue.
6. Ouvrir l'examen dans un 2e navigateur pendant qu'il est en cours : exclusion « a utilisé un autre navigateur ».
7. Export CSV / Excel / PDF depuis la page de l'examen : colonnes Statut et Écarts signalés.

## Sessions en direct (sans compte)

1. **createur@exemple.com** → Sessions en direct → choisir un quiz, cliquer sur « Téléphone » (un seul appareil ; un 2e clic sur « Ordinateur » donnerait les deux, « Tous » remet les trois) → « Ouvrir la salle d'attente ».
2. Projeter la page (bouton « Projeter en plein écran ») : code, lien et QR code s'affichent en grand.
3. Depuis un ordinateur, ouvrir le lien : « Cette session se passe uniquement sur téléphone », impossible d'entrer.
4. Depuis deux ou trois téléphones (même Wi-Fi, `npm run dev:client:reseau`) : scanner le QR code, taper un nom.
   Chacun a un personnage (bouton « Changer de personnage ») et voit ceux des autres arriver, comme le professeur.
   Les réactions (👋 🔥 😂 😎 👏 🎉) apparaissent quelques secondes au-dessus du personnage, chez tous et sur l'écran projeté.
5. Rejoindre une deuxième fois avec un autre nom, puis cliquer sur la corbeille à côté de ce nom chez le professeur :
   le téléphone affiche « Vous avez été retiré de la session ».
6. « Lancer le test » : tous les téléphones passent à la question 1 ; plus personne ne peut être retiré.
   Le tableau montre les scores et les barres d'avancement toutes les 2 secondes.
7. Avec « Surveillance » cochée, chaque élève clique « Commencer le test » (plein écran) ; changer d'application exclut.
   L'élève exclu reste sur la session : il voit la progression des autres. Revenir sur /rejoindre avec le même navigateur
   le ramène à son exclusion (impossible de revenir sous un autre nom).
   Un élève qui a fini voit aussi la progression de la salle, en direct.
   En session surveillée sur ordinateur, « Entrer dans la salle » passe en plein écran ; le test démarre tout seul
   au lancement (aucun clic). Un élève qui n'est plus en plein écran au départ voit un voile « Passez en plein écran »
   tant qu'il n'y est pas revenu ; ensuite Échap l'exclut. Chaque arrivée s'annonce chez tous (« Karim a rejoint la salle »).
   Session **libre** (sans « Surveillance ») : changer d'onglet ou essayer de copier affiche « Le professeur a été prévenu »
   à l'élève, qui continue ; chez le professeur, l'élève a un badge « n alertes » et la carte « Anti-triche » montre
   chaque écart avec l'heure, dès qu'il arrive.
8. « Terminer et afficher le podium » : podium des 3 meilleurs (les exclus n'y sont pas), carte « Écarts détectés »
   (exclus et signalés, avec l'heure), classement complet, export CSV / Excel / PDF.
   Sur les téléphones, le podium et le classement final s'affichent aussi.
   La carte « Tricheurs » résume, pour chacun : exclu ou signalé, les types d'écart (×n) et l'heure de chacun ;
   « Aucune triche détectée » sinon.
9. Après la fin, « Rejoindre une autre session » (ou recharger /rejoindre) ramène à la saisie du code.

## Historique, catégories, mot de passe oublié

1. **Sessions en direct** → une session terminée → « Effacer » ; « Effacer les sessions terminées » (les ouvertes restent).
   Sur la page de résultats : « Afficher l'anti-triche » cache ou montre les alertes et la carte Tricheurs (mémorisé).
2. **createur@** → Catégories → « Demander la suppression » sur une catégorie : bandeau « Suppression demandée par vous »,
   « Annuler ma demande ». **admin@** → compteur sur « Catégories », la demande est en tête : « Refuser la demande » ou « Supprimer »
   (impossible si des quiz l'utilisent).
3. Connexion → « Mot de passe oublié ? » → e-mail de **lina@** → le lien s'affiche dans la console du serveur → l'ouvrir,
   choisir un nouveau mot de passe → se connecter avec. Le lien ne marche qu'une fois, 30 minutes.
4. **admin@** → Utilisateurs → « Mot de passe oublié » sur un compte : un lien valable 24 h, à copier et transmettre.
