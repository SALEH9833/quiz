// Applique les migrations qui manquent à la base de .env (développement ou production).
// npm run migrer -w serveur
// Chaque fichier migrations/NNN_nom.sql s'enregistre lui-même dans la table « migration » :
// on n'exécute que ceux dont la version n'y est pas encore.
import { readdir, readFile } from 'node:fs/promises';
import { fermerConnexions, requete } from '../src/db.js';

const dossier = new URL('../migrations/', import.meta.url);

async function versionsAppliquees() {
  const { rows } = await requete("SELECT to_regclass('public.migration') IS NOT NULL AS existe");
  if (!rows[0].existe) return new Set();
  const { rows: versions } = await requete('SELECT version FROM migration');
  return new Set(versions.map((v) => v.version));
}

try {
  const faites = await versionsAppliquees();
  const fichiers = (await readdir(dossier)).filter((f) => f.endsWith('.sql')).sort();
  let appliquees = 0;
  for (const fichier of fichiers) {
    const version = fichier.replace(/\.sql$/, '');
    if (faites.has(version)) continue;
    await requete(await readFile(new URL(fichier, dossier), 'utf8'));
    console.log(`✔ ${version}`);
    appliquees++;
  }
  console.log(appliquees ? `${appliquees} migration(s) appliquée(s).` : 'La base est déjà à jour.');
} catch (err) {
  console.error('Échec de la migration :', err.message);
  process.exitCode = 1;
} finally {
  await fermerConnexions();
}
