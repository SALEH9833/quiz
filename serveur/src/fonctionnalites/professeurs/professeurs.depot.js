import { requete, transaction } from '../../db.js';

const COLONNES = `d.id, d.etablissement, d.matiere, d.message, d.lien, d.statut, d.motif_refus, d.cree_le, d.traitee_le`;

// Un nouveau compte (joueur) et sa demande : tout ou rien
export function creerCompteEtDemande(compte, demande) {
  return transaction(async (client) => {
    const { rows: [utilisateur] } = await client.query(
      `INSERT INTO utilisateur (pseudo, email, mot_de_passe_hache) VALUES ($1, $2, $3)
       RETURNING id, pseudo, email, role, avatar, actif, cree_le`,
      [compte.pseudo, compte.email, compte.motDePasseHache]
    );
    const enregistree = await insererDemande(client, utilisateur.id, demande);
    return { utilisateur, demande: enregistree };
  });
}

export function creerDemande(utilisateurId, demande) {
  return insererDemande({ query: requete }, utilisateurId, demande);
}

async function insererDemande(client, utilisateurId, { etablissement, matiere, message, lien }) {
  const { rows } = await client.query(
    `INSERT INTO demande_professeur (utilisateur_id, etablissement, matiere, message, lien)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, etablissement, matiere, message, lien, statut, motif_refus, cree_le, traitee_le`,
    [utilisateurId, etablissement, matiere, message, lien]
  );
  return rows[0];
}

export async function derniereDemande(utilisateurId) {
  const { rows } = await requete(
    `SELECT ${COLONNES} FROM demande_professeur d WHERE d.utilisateur_id = $1 ORDER BY d.cree_le DESC LIMIT 1`,
    [utilisateurId]
  );
  return rows[0] ?? null;
}

export async function courrielsAdmins() {
  const { rows } = await requete(`SELECT email FROM utilisateur WHERE role = 'ADMIN' AND actif`);
  return rows.map((r) => r.email);
}

export async function lister(statut) {
  const { rows } = await requete(
    `SELECT ${COLONNES}, u.id AS utilisateur_id, u.pseudo, u.email, u.role, u.actif, t.pseudo AS traitee_par
     FROM demande_professeur d
     JOIN utilisateur u ON u.id = d.utilisateur_id
     LEFT JOIN utilisateur t ON t.id = d.traitee_par
     WHERE $1::varchar IS NULL OR d.statut = $1
     ORDER BY (d.statut = 'EN_ATTENTE') DESC, d.cree_le DESC
     LIMIT 200`,
    [statut]
  );
  return rows;
}

export async function nombreEnAttente() {
  const { rows } = await requete(`SELECT count(*)::int AS n FROM demande_professeur WHERE statut = 'EN_ATTENTE'`);
  return rows[0].n;
}

// La décision : la demande passe en ACCEPTEE ou REFUSEE ; acceptée, le compte joueur devient créateur
export function decider(id, adminId, decision, motif) {
  return transaction(async (client) => {
    const { rows: [demande] } = await client.query(
      `SELECT d.id, d.statut, u.id AS utilisateur_id, u.pseudo, u.email, u.role
       FROM demande_professeur d JOIN utilisateur u ON u.id = d.utilisateur_id
       WHERE d.id = $1 FOR UPDATE OF d`,
      [id]
    );
    if (!demande || demande.statut !== 'EN_ATTENTE') return { demande };
    await client.query(
      `UPDATE demande_professeur SET statut = $2, motif_refus = $3, traitee_le = now(), traitee_par = $4 WHERE id = $1`,
      [id, decision, motif, adminId]
    );
    if (decision === 'ACCEPTEE') {
      await client.query(`UPDATE utilisateur SET role = 'CREATEUR' WHERE id = $1 AND role = 'JOUEUR'`, [demande.utilisateur_id]);
    }
    return { demande, traitee: true };
  });
}
