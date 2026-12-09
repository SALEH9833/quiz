import { requete } from '../../db.js';

// Jamais le haché du mot de passe dans ce qui sort de la base, sauf pour la connexion
const COLONNES_PUBLIQUES = 'id, pseudo, email, role, avatar, actif, cree_le';

export async function creerUtilisateur({ pseudo, email, motDePasseHache }) {
  const { rows } = await requete(
    `INSERT INTO utilisateur (pseudo, email, mot_de_passe_hache)
     VALUES ($1, $2, $3)
     RETURNING ${COLONNES_PUBLIQUES}`,
    [pseudo, email, motDePasseHache]
  );
  return rows[0];
}

export async function trouverParEmailAvecHache(email) {
  const { rows } = await requete(
    `SELECT ${COLONNES_PUBLIQUES}, mot_de_passe_hache FROM utilisateur WHERE email = $1`,
    [email]
  );
  return rows[0] ?? null;
}

export async function trouverParId(id) {
  const { rows } = await requete(
    `SELECT ${COLONNES_PUBLIQUES} FROM utilisateur WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}