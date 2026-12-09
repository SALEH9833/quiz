import pg from 'pg';
import { config } from './config.js';

const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

// Toujours des requêtes paramétrées ($1, $2…) : jamais de valeur collée dans le SQL
export function requete(texte, valeurs = []) {
  return pool.query(texte, valeurs);
}

export async function verifierConnexion() {
  const { rows } = await pool.query(
    'SELECT version FROM migration ORDER BY version DESC LIMIT 1'
  );
  return rows[0]?.version ?? 'aucune';
}

// Pour les tests : libère les connexions, sinon Node attend indéfiniment
export function fermerConnexions() {
  return pool.end();
}

// Tout ou rien : si une étape échoue, toutes les précédentes sont annulées
export async function transaction(travail) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultat = await travail(client);
    await client.query('COMMIT');
    return resultat;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}