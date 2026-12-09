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