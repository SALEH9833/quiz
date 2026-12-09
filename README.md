# Application de quiz

Application web pour créer des quiz éducatifs et y jouer : classement, chronomètre, partage du score.

**Pile technique :** React, Express, PostgreSQL.

## État du projet
- [x] Cahier des charges
- [x] Diagrammes de cas d'utilisation (`docs/uml`)
- [x] Diagramme de classes
- [x] Diagrammes de séquence
- [x] Diagramme d'états-transitions et modèle relationnel
- [ ] Architecture et mise en place du projet
- [ ] Développement

## Lancer en développement

Deux terminaux, depuis la racine :
```bash
npm run dev:serveur   # API Express sur http://localhost:3001
npm run dev:client    # React sur http://localhost:5173
```
Ouvrir **http://localhost:5173**. Vite renvoie `/api` vers Express : une seule origine, donc les cookies `httpOnly` passent sans CORS.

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
Les fichiers `tests/*.http` restent utiles pour explorer l'API à la main.

