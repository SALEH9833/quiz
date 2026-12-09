import { requete } from '../../db.js';

export async function listerCategories() {
  const { rows } = await requete('SELECT id, nom FROM categorie ORDER BY nom');
  return rows;
}