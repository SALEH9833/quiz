import { requete, transaction } from '../../db.js';

// ---------- Le professeur ----------

export async function listerClasses(professeurId) {
  const { rows } = await requete(
    `SELECT c.id, c.nom, c.code_invitation, c.cree_le,
            (SELECT count(*)::int FROM classe_eleve WHERE classe_id = c.id) AS nombre_eleves
     FROM classe c WHERE c.professeur_id = $1 ORDER BY c.nom`,
    [professeurId]
  );
  return rows;
}

export async function creerClasse(professeurId, nom, code) {
  const { rows } = await requete(
    `INSERT INTO classe (professeur_id, nom, code_invitation) VALUES ($1, $2, $3)
     RETURNING id, nom, code_invitation, cree_le`,
    [professeurId, nom, code]
  );
  return rows[0];
}

// La classe du professeur (anti-IDOR : celle d'un autre « n'existe pas »)
export async function trouverClasse(id, professeurId) {
  const { rows } = await requete(
    'SELECT id, nom, code_invitation, cree_le FROM classe WHERE id = $1 AND professeur_id = $2', [id, professeurId]
  );
  return rows[0] ?? null;
}

// Les élèves : pseudo, e-mail (le professeur gère sa classe), nom importé, compte activé ou non
export async function elevesDeLaClasse(classeId) {
  const { rows } = await requete(
    `SELECT u.id, u.pseudo, u.email, u.actif, ce.prenom, ce.nom, ce.ajoute_le, ce.compte_cree,
            NOT ce.compte_cree OR u.mot_de_passe_change_le IS NOT NULL AS active
     FROM classe_eleve ce JOIN utilisateur u ON u.id = ce.eleve_id
     WHERE ce.classe_id = $1
     ORDER BY lower(COALESCE(ce.nom, u.pseudo)), lower(COALESCE(ce.prenom, ''))`,
    [classeId]
  );
  return rows;
}

export async function renommerClasse(id, nom) {
  await requete('UPDATE classe SET nom = $2 WHERE id = $1', [id, nom]);
}

export async function supprimerClasse(id) {
  await requete('DELETE FROM classe WHERE id = $1', [id]);
}

export async function changerCode(id, code) {
  const { rows } = await requete('UPDATE classe SET code_invitation = $2 WHERE id = $1 RETURNING code_invitation', [id, code]);
  return rows[0];
}

export async function retirerEleve(classeId, eleveId) {
  const { rowCount } = await requete('DELETE FROM classe_eleve WHERE classe_id = $1 AND eleve_id = $2', [classeId, eleveId]);
  return rowCount > 0;
}

export async function eleveDeLaClasse(classeId, eleveId) {
  const { rows } = await requete(
    `SELECT u.id, u.pseudo, u.email, u.actif, ce.prenom, ce.compte_cree, u.mot_de_passe_change_le IS NOT NULL AS mot_de_passe_choisi
     FROM classe_eleve ce JOIN utilisateur u ON u.id = ce.eleve_id WHERE ce.classe_id = $1 AND ce.eleve_id = $2`,
    [classeId, eleveId]
  );
  return rows[0] ?? null;
}

// Importer une liste : chaque élève dans la même transaction ; le compte est créé s'il n'existe pas.
// Renvoie, pour chaque ligne : le compte, s'il a été créé, s'il était déjà dans la classe.
export function importerEleves(classeId, eleves, { pseudoLibre, hache }) {
  return transaction(async (c) => {
    const resultats = [];
    for (const e of eleves) {
      let { rows: [compte] } = await c.query('SELECT id, pseudo, email, role, actif FROM utilisateur WHERE email = $1', [e.email]);
      let cree = false;
      if (!compte) {
        const pseudo = await pseudoLibre(e, c);
        ({ rows: [compte] } = await c.query(
          `INSERT INTO utilisateur (pseudo, email, mot_de_passe_hache) VALUES ($1, $2, $3) RETURNING id, pseudo, email, role, actif`,
          [pseudo, e.email, await hache()]
        ));
        cree = true;
      }
      if (compte.role !== 'JOUEUR') { resultats.push({ ...e, erreur: 'ce compte est un compte professeur ou administrateur' }); continue; }
      if (!compte.actif) { resultats.push({ ...e, erreur: 'ce compte est désactivé' }); continue; }
      const { rowCount } = await c.query(
        `INSERT INTO classe_eleve (classe_id, eleve_id, prenom, nom, compte_cree) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (classe_id, eleve_id) DO NOTHING`,
        [classeId, compte.id, e.prenom, e.nom, cree]
      );
      resultats.push({ ...e, compte, cree, deja: rowCount === 0 });
    }
    return resultats;
  });
}

export async function pseudoPris(pseudo, c) {
  const { rows } = await c.query('SELECT 1 FROM utilisateur WHERE lower(pseudo) = lower($1)', [pseudo]);
  return rows.length > 0;
}

// ---------- L'élève ----------

export async function classeParCode(code) {
  const { rows } = await requete(
    `SELECT c.id, c.nom, u.pseudo AS professeur,
            (SELECT count(*)::int FROM classe_eleve WHERE classe_id = c.id) AS nombre_eleves
     FROM classe c JOIN utilisateur u ON u.id = c.professeur_id
     WHERE c.code_invitation = $1`,
    [code]
  );
  return rows[0] ?? null;
}

export async function rejoindre(classeId, eleveId) {
  const { rowCount } = await requete(
    'INSERT INTO classe_eleve (classe_id, eleve_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [classeId, eleveId]
  );
  return rowCount > 0;
}

export async function mesClasses(eleveId) {
  const { rows } = await requete(
    `SELECT c.id, c.nom, u.pseudo AS professeur, ce.ajoute_le,
            (SELECT count(*)::int FROM classe_eleve WHERE classe_id = c.id) AS nombre_eleves
     FROM classe_eleve ce JOIN classe c ON c.id = ce.classe_id JOIN utilisateur u ON u.id = c.professeur_id
     WHERE ce.eleve_id = $1 ORDER BY ce.ajoute_le DESC`,
    [eleveId]
  );
  return rows;
}

export async function quitter(classeId, eleveId) {
  const { rowCount } = await requete('DELETE FROM classe_eleve WHERE classe_id = $1 AND eleve_id = $2', [classeId, eleveId]);
  return rowCount > 0;
}
