// Lancé une fois avant les tests : recrée la base de test à partir des migrations.
// Garde-fou : refuse de toucher une base dont le nom ne finit pas par « _test ».
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const url = process.env.DATABASE_URL;
const nomBase = url ? new URL(url).pathname.slice(1) : '';
if (process.env.NODE_ENV !== 'test' || !nomBase.endsWith('_test')) {
  console.error(`Refusé : la base « ${nomBase} » n'est pas une base de test (NODE_ENV=test et nom en _test obligatoires).`);
  process.exit(1);
}

const dossier = (nom) => new URL(`../${nom}/`, import.meta.url);
const client = new pg.Client({ connectionString: url });

try {
  await client.connect();
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');

  const migrations = (await readdir(dossier('migrations'))).filter((f) => f.endsWith('.sql')).sort();
  for (const fichier of migrations) {
    await client.query(await readFile(new URL(fichier, dossier('migrations')), 'utf8'));
  }
  await client.query(await readFile(new URL('categories.sql', dossier('donnees')), 'utf8'));

  console.log(`Base ${nomBase} prête (${migrations.length} migration(s)).`);
} catch (err) {
  console.error('Préparation de la base de test impossible :', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
