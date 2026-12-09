# Mettre l'application en ligne (Render + Neon)

En ligne, **un seul service** fait tout : Express sert l'API (`/api/v1`) et le site React construit (`client/dist`).
Une seule adresse, donc les cookies `httpOnly` et `SameSite=Strict` marchent comme en développement.

| Pièce | Où | Gratuit ? |
| --- | --- | --- |
| Base PostgreSQL **18** | [Neon](https://neon.com) | Oui |
| Serveur + site | [Render](https://render.com), « Web Service » | Oui (s'endort après 15 min sans visite) |

## 1. La base de données (Neon)

1. Créer un compte sur neon.com, puis **New Project**.
2. **Postgres version : 18** (obligatoire : les tables utilisent `uuidv7()`, qui n'existe pas en 17).
   Région : la plus proche (Europe, Frankfurt).
3. **Connect** → copier la *connection string*. Elle ressemble à :
   `postgresql://neondb_owner:MOT_DE_PASSE@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`
4. Remplacer la fin `?sslmode=require&channel_binding=require` par **`?sslmode=verify-full`**
   (connexion chiffrée et certificat vérifié ; évite un avertissement du pilote `pg`).

## 2. Le serveur (Render)

1. Créer un compte sur render.com avec GitHub, puis **New → Web Service** → choisir le dépôt `SALEH9833/quiz`.
2. Réglages :

| Champ | Valeur |
| --- | --- |
| Branch | `main` |
| Runtime | Node |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Instance Type | Free |

   `--include=dev` : Vite (qui construit le site) est une dépendance de développement.
   `npm start` applique d'abord les migrations qui manquent, puis lance le serveur.

3. **Environment Variables** :

| Nom | Valeur |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | l'adresse Neon de l'étape 1 (avec `sslmode=verify-full`) |
| `JWT_SECRET` | 48 octets aléatoires : `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` — **jamais** celui du `.env` de développement |
| `URL_SITE` | l'adresse du site, ex. `https://quiz-xxxx.onrender.com` (sans `/` à la fin) |

4. **Create Web Service**. Le premier déploiement prend quelques minutes ; les journaux (Logs) doivent finir par :
   `✔ 001_creer_tables` … `✔ 008_demandes_mots_de_passe` puis `API sur … (base : migration 008_…)`.
5. Render affiche l'adresse du site (`https://….onrender.com`) : la mettre dans `URL_SITE` si ce n'est pas déjà fait
   (Environment → modifier → le service redémarre).

Ensuite, chaque fusion sur `main` redéploie automatiquement.

## 3. Les comptes de départ

La base en ligne est vide. Pour la remplir avec les comptes et quiz de démonstration, depuis votre PC (PowerShell,
dossier du projet) — `DATABASE_URL` est prise dans le terminal, avant celle du fichier `.env` :

```powershell
$env:DATABASE_URL = "postgresql://…neon.tech/neondb?sslmode=verify-full"
npm run semer
Remove-Item Env:DATABASE_URL
```

⚠ Les comptes de démo ont tous le mot de passe `demo-quiz-2026`, écrit dans le dépôt public. Pour des tests, c'est
pratique ; mais dès que de vraies personnes utilisent le site, se connecter en `admin@exemple.com` et changer son
mot de passe (**Mon compte**), ou désactiver les comptes de démo dans **Utilisateurs**.

## 4. Vérifier

- Ouvrir l'adresse Render : la page d'accueil s'affiche (la première visite après un sommeil prend ~1 minute).
- Se connecter, jouer un quiz, lancer une session et la rejoindre **depuis un téléphone en 4G** : le QR code
  pointe vers l'adresse en ligne, plus besoin d'être sur le même Wi-Fi.
- Puis suivre [`recette.md`](recette.md).

## Bon à savoir

- **Sommeil :** le service gratuit s'endort après 15 minutes sans visite ; le réveil prend environ une minute.
  Avant une présentation, ouvrir le site **5 minutes avant**. (Le plan payant « Starter » ne dort jamais.)
- **E-mails :** aucun service d'envoi n'est branché ; « Mot de passe oublié » écrit le lien dans les journaux Render.
  En attendant, l'admin crée les liens depuis **Utilisateurs → Mot de passe oublié**.
  Pour de vrais e-mails : un service comme Brevo ou Resend, branché dans `serveur/src/courriel.js`.
- **Secrets :** ils ne vivent que dans les variables d'environnement de Render, jamais dans le dépôt.
