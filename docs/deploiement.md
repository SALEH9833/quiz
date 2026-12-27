# Mettre l'application en ligne (Render + Neon)

En ligne, un seul service fait tout : Express sert l'API (/api/v1) et le site React construit (client/dist).
Une seule adresse, donc les cookies httpOnly et SameSite=Strict marchent comme en développement.

| Pièce | Où | Gratuit ? |
| --- | --- | --- |
| Base PostgreSQL 18 | [Neon](https://neon.com) | Oui |
| Serveur + site | [Render](https://render.com), « Web Service » | Oui (s'endort après 15 min sans visite) |

## 1. La base de données (Neon)

Étape 1 : Créer un compte sur neon.com, puis New Project.

Étape 2 : Postgres version : 18 (obligatoire : les tables utilisent uuidv7(), qui n'existe pas en 17).
Région : la plus proche (Europe, Frankfurt).

Étape 3 : Connect → copier la connection string. Elle ressemble à :
postgresql://neondb_owner:MOT_DE_PASSE@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require

Étape 4 : Remplacer la fin ?sslmode=require&channel_binding=require par ?sslmode=verify-full
(connexion chiffrée et certificat vérifié ; évite un avertissement du pilote pg).

## 2. Le serveur (Render)

Étape 1 : Créer un compte sur render.com avec GitHub, puis New → Web Service → choisir le dépôt SALEH9833/quiz.

Étape 2 : Réglages :

| Champ | Valeur |
| --- | --- |
| Branch | main |
| Runtime | Node |
| Build Command | npm ci --include=dev && npm run build |
| Start Command | npm start |
| Instance Type | Free |

--include=dev : Vite (qui construit le site) est une dépendance de développement.
npm start applique d'abord les migrations qui manquent, puis lance le serveur.

Étape 3 : Environment Variables :

| Nom | Valeur |
| --- | --- |
| NODE_ENV | production |
| DATABASE_URL | l'adresse Neon de l'étape 1 (avec sslmode=verify-full) |
| JWT_SECRET | 48 octets aléatoires : node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))", jamais celui du .env de développement |
| URL_SITE | l'adresse du site, ex. https://quiz-xxxx.onrender.com (sans / à la fin) |
| INACTIVITE_MINUTES | facultatif : déconnexion après ce temps sans activité (30 par défaut) |
| BREVO_CLE_API | facultatif : la clé API Brevo pour envoyer de vrais e-mails (voir plus bas) |
| VAPID_PUBLIQUE et VAPID_PRIVEE | facultatif : les clés des notifications (voir plus bas) ; sans elles, la carte Notifications ne s'affiche pas |
| COURRIEL_EXPEDITEUR | facultatif : YümmaDev Quiz <noreply@yummadev.com>, une adresse validée chez Brevo |

Étape 4 : Create Web Service. Le premier déploiement prend quelques minutes ; les journaux (Logs) doivent finir par :
✔ 001_creer_tables … puis API sur … (base : migration …) avec la dernière migration.

Étape 5 : Render affiche l'adresse du site (https://….onrender.com) : la mettre dans URL_SITE si ce n'est pas déjà fait
(Environment → modifier → le service redémarre).

Ensuite, chaque fusion sur main redéploie automatiquement.

## 3. Les comptes de départ

La base en ligne est vide. Pour la remplir avec les comptes et quiz de démonstration, depuis votre PC (PowerShell,
dossier du projet), DATABASE_URL est prise dans le terminal, avant celle du fichier .env :

    $env:DATABASE_URL = "postgresql://…neon.tech/neondb?sslmode=verify-full"
    npm run semer
    Remove-Item Env:DATABASE_URL

⚠ Les comptes de démo ont tous le mot de passe demo-quiz-2026, écrit dans le dépôt public. Pour des tests, c'est
pratique ; mais dès que de vraies personnes utilisent le site, se connecter en admin@exemple.com et changer son
mot de passe (Mon compte), ou désactiver les comptes de démo dans Utilisateurs.

## 4. Vérifier

Ouvrir l'adresse Render : la page d'accueil s'affiche (la première visite après un sommeil prend ~1 minute).

Se connecter, jouer un quiz, lancer une session et la rejoindre depuis un téléphone en 4G : le QR code
pointe vers l'adresse en ligne, plus besoin d'être sur le même Wi-Fi.

Puis suivre [recette.md](recette.md).

## Bon à savoir

Sommeil : le service gratuit s'endort après 15 minutes sans visite ; le réveil prend environ une minute.
Avant une présentation, ouvrir le site 5 minutes avant. (Le plan payant « Starter » ne dort jamais.)

E-mails : aucun service d'envoi n'est branché ; « Mot de passe oublié » écrit le lien dans les journaux Render.
En attendant, l'admin crée les liens depuis Utilisateurs → Mot de passe oublié.
Pour de vrais e-mails : un service comme Brevo ou Resend, branché dans serveur/src/courriel.js.

Secrets : ils ne vivent que dans les variables d'environnement de Render, jamais dans le dépôt.

## Envoyer de vrais e-mails (Brevo)

Sans configuration, les e-mails (mot de passe oublié, inscription à un examen) s'affichent seulement dans les
journaux du serveur. Pour les envoyer vraiment, avec l'offre gratuite de Brevo (300 e-mails par jour) :

Étape 1 : Créer un compte sur brevo.com.

Étape 2 : Senders, domains & dedicated IPs → Domains → Add a domain : votre domaine (ici yummadev.com).
Brevo donne des enregistrements DNS (TXT pour le code Brevo, DKIM, DMARC) : les ajouter dans Cloudflare → DNS
(proxy désactivé, nuage gris), puis cliquer Verify chez Brevo.

Étape 3 : SMTP & API → API Keys → Generate a new API key : copier la clé (xkeysib-…), elle ne s'affiche qu'une fois.

Étape 4 : Sur Render, Environment : BREVO_CLE_API = la clé, COURRIEL_EXPEDITEUR = YümmaDev Quiz <noreply@yummadev.com> (l'expéditeur doit être vérifié chez Brevo).
Le service redémarre.

Étape 5 : Tester : « Mot de passe oublié » avec votre propre adresse. Si rien n'arrive, regarder les journaux Render :
la raison du refus de Brevo y est écrite.

Un e-mail qui ne part pas ne bloque jamais l'action (l'élève est inscrit, le lien reste valable).

Adresse de contact : dans Cloudflare, Email, Email Routing, contact@yummadev.com est renvoyée vers la boîte Gmail. Garder un seul enregistrement _dmarc dans le DNS.

## Annonces (facultatif)

Sans configuration, le site n'affiche aucune annonce et /ads.txt répond 404.

Étape 1 : Dans Render, Environment, ajouter ADSENSE_CLIENT (l'identifiant éditeur, de la forme ca-pub-1234567890123456) et ADSENSE_EMPLACEMENT (l'identifiant du bloc d'annonces, des chiffres).

Étape 2 : Redéployer : les deux valeurs sont lues pendant la construction du site. Le serveur répond alors à /ads.txt et autorise les adresses de la régie dans la politique de sécurité.

Les annonces n'apparaissent que sur les pages publiques (accueil, fiche d'un quiz, classements, résultat). Jamais pendant une partie, une session en classe, un examen, ni dans l'espace des professeurs.

## Cloudflare devant le site (nuage orange)

Le serveur reconnaît la vraie adresse du visiteur derrière Cloudflare : il ne croit X-Forwarded-For que si la connexion vient d'une adresse de Cloudflare. Les limites d'essais restent donc par élève, et le journal de sécurité note la bonne adresse.

Étape 1 : Déployer cette version sur Render (avant de passer au nuage orange).

Étape 2 : Cloudflare, DNS, Records : la ligne quiz passe de DNS only (nuage gris) à Proxied (nuage orange).

Étape 3 : Cloudflare, SSL/TLS : mode Full (strict). Jamais Flexible (boucle de redirections avec Render).

Étape 4 : Vérifier : se connecter avec un mauvais mot de passe, puis Administration, Sécurité : l'adresse notée est la sienne, pas une adresse de Cloudflare.

Les plages d'adresses de Cloudflare sont dans serveur/src/securite/ipClient.js (https://www.cloudflare.com/ips/). Elles changent rarement.

## Avant une séance avec une grande classe (100 élèves ou plus)

Mesuré en local avec 130 élèves sans compte, tous derrière la même adresse IP, dans une session en direct : environ 120 requêtes par seconde dans la salle d'attente et 165 pendant le test, sans erreur, réponse médiane sous 15 ms. Le serveur a besoin d'environ un quart de processeur.

Étape 1 : Render, le service, Settings, Instance Type : passer de Free (0,1 processeur) à Starter (0,5 processeur) avant la séance. On peut revenir à Free ensuite.

Étape 2 : Neon, Branches, la branche principale, Edit compute : taille maximale 2 CU (le plan gratuit le permet).

Étape 3 : 10 minutes avant, ouvrir le site et lancer une session de test : le serveur et la base sont réveillés.

Étape 4 : Créer la session en direct, puis projeter le code ou le QR code.


## Notifications (Web Push)

Étape 1 : sur votre ordinateur, dans le dossier du projet : npm run cles-notifications -w serveur. La commande affiche deux lignes, VAPID_PUBLIQUE=… et VAPID_PRIVEE=….

Étape 2 : copier ces deux lignes dans serveur/.env (pour essayer en local) et, sur Render, dans Environment (deux variables). Le service redémarre. Ne jamais les partager ni les mettre dans Git.

Étape 3 : tester : se connecter, Mon compte, Notifications, « Activer sur cet appareil », accepter la demande du navigateur, puis s'envoyer un message depuis un autre compte.

Changer les clés désabonne tous les appareils : chacun devra réactiver les notifications. Sur iPhone et iPad, les notifications marchent seulement quand le site est installé sur l'écran d'accueil (iOS 16.4 ou plus récent).

## Google Search Console (indexation)

Étape 1 : ouvrir https://search.google.com/search-console et ajouter une propriété de type Domaine : salehmahamatsaleh.com.

Étape 2 : Google donne un enregistrement TXT : l'ajouter dans Cloudflare, DNS (type TXT, nom @), puis cliquer Vérifier.

Étape 3 : menu Sitemaps : envoyer https://quiz.salehmahamatsaleh.com/sitemap.xml. Le plan se met à jour tout seul à chaque nouveau quiz ou cours publié.

Étape 4 : menu Inspection de l'URL : coller l'adresse d'un quiz, puis Demander une indexation pour accélérer la première fois. Les premières pages apparaissent en général en quelques jours.
