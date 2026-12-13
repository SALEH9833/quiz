import { requete, transaction } from '../../db.js';

const COLONNES = `d.id, d.pseudo, d.email, d.etablissement, d.matiere, d.message, d.lien, d.statut, d.motif_refus,
  d.cree_le, d.traitee_le, d.compte_cree`;

export async function creerDemande({ pseudo, email, etablissement, matiere, message, lien }) {
  const { rows } = await requete(
    `INSERT INTO demande_professeur (pseudo, email, etablissement, matiere, message, lien)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, pseudo, email, etablissement, matiere, message, lien, statut, motif_refus, cree_le, traitee_le, compte_cree`,
    [pseudo, email, etablissement, matiere, message, lien]
  );
  return rows[0];
}

// Le pseudo est-il pris par un autre compte que celui de cet e-mail ?
export async function pseudoPrisParUnAutre(pseudo, email) {
  const { rows } = await requete(
    'SELECT 1 FROM utilisateur WHERE lower(pseudo) = lower($1) AND email <> $2',
    [pseudo, email]
  );
  return rows.length > 0;
}

export async function derniereDemande(email) {
  const { rows } = await requete(
    `SELECT ${COLONNES} FROM demande_professeur d WHERE d.email = $1 ORDER BY d.cree_le DESC LIMIT 1`,
    [email]
  );
  return rows[0] ?? null;
}

export async function courrielsAdmins() {
  const { rows } = await requete(`SELECT email FROM utilisateur WHERE role = 'ADMIN' AND actif`);
  return rows.map((r) => r.email);
}

// a_activer : compte créé à l'acceptation, dont le professeur n'a pas encore choisi le mot de passe
export async function lister(statut) {
  const { rows } = await requete(
    `SELECT ${COLONNES}, u.id AS utilisateur_id, u.actif, u.pseudo AS pseudo_compte,
            (d.compte_cree AND u.mot_de_passe_change_le IS NULL) AS a_activer,
            t.pseudo AS traitee_par
     FROM demande_professeur d
     LEFT JOIN utilisateur u ON u.id = d.utilisateur_id
     LEFT JOIN utilisateur t ON t.id = d.traitee_par
     WHERE $1::varchar IS NULL OR d.statut = $1
     ORDER BY (d.statut = 'EN_ATTENTE') DESC, d.cree_le DESC
     LIMIT 200`,
    [statut]
  );
  return rows;
}

export async function trouver(id) {
  const { rows } = await requete(
    `SELECT ${COLONNES}, d.utilisateur_id, (d.compte_cree AND u.mot_de_passe_change_le IS NULL) AS a_activer, u.actif, u.pseudo AS pseudo_compte
     FROM demande_professeur d LEFT JOIN utilisateur u ON u.id = d.utilisateur_id WHERE d.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function nombreEnAttente() {
  const { rows } = await requete(`SELECT count(*)::int AS n FROM demande_professeur WHERE statut = 'EN_ATTENTE'`);
  return rows[0].n;
}

// Le premier pseudo libre : le pseudo demandé, sinon pseudo_2, pseudo_3…
async function pseudoLibre(client, pseudo) {
  for (let n = 1; n < 1000; n += 1) {
    const essai = n === 1 ? pseudo : `${pseudo.slice(0, 30 - String(n).length - 1)}_${n}`;
    const { rows } = await client.query('SELECT 1 FROM utilisateur WHERE lower(pseudo) = lower($1)', [essai]);
    if (rows.length === 0) return essai;
  }
  throw new Error('Aucun pseudo libre');
}

// La décision, tout ou rien. Acceptée : le compte de cet e-mail devient CREATEUR, ou un compte CREATEUR est créé
export function decider(id, adminId, decision, motif, hacheInutilisable) {
  return transaction(async (client) => {
    const { rows: [demande] } = await client.query(
      'SELECT id, statut, pseudo, email FROM demande_professeur WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (!demande || demande.statut !== 'EN_ATTENTE') return { demande };

    let compte = null;
    if (decision === 'ACCEPTEE') {
      const { rows: [existant] } = await client.query(
        'SELECT id, pseudo, role, actif FROM utilisateur WHERE email = $1 FOR UPDATE',
        [demande.email]
      );
      if (existant) {
        if (existant.role === 'JOUEUR') await client.query(`UPDATE utilisateur SET role = 'CREATEUR' WHERE id = $1`, [existant.id]);
        compte = { id: existant.id, pseudo: existant.pseudo, cree: false };
      } else {
        const pseudo = await pseudoLibre(client, demande.pseudo);
        const { rows: [nouveau] } = await client.query(
          `INSERT INTO utilisateur (pseudo, email, mot_de_passe_hache, role) VALUES ($1, $2, $3, 'CREATEUR') RETURNING id`,
          [pseudo, demande.email, hacheInutilisable]
        );
        compte = { id: nouveau.id, pseudo, cree: true };
      }
    }
    await client.query(
      `UPDATE demande_professeur
       SET statut = $2, motif_refus = $3, traitee_le = now(), traitee_par = $4, utilisateur_id = $5, compte_cree = $6
       WHERE id = $1`,
      [id, decision, motif, adminId, compte?.id ?? null, compte?.cree ?? false]
    );
    return { demande, compte, traitee: true };
  });
}
