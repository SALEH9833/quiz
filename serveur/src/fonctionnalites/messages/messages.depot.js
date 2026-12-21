import { requete } from '../../db.js';

// ---------- À qui puis-je écrire ? ----------
// Un élève : les professeurs de ses classes. Un professeur : les élèves de ses classes et l'administration.
// Un administrateur : les professeurs et les autres administrateurs. (Jamais un élève à un autre élève.)
// Ses contacts proposés : ceux avec qui il a un lien (classe, professeur, administration).
// Élève : ses professeurs et les élèves de sa classe. Professeur : ses élèves et l'administration.
// Administration : les professeurs. (Tout le monde peut aussi chercher n'importe qui : voir recherche.)
export async function contacts(utilisateur) {
  if (utilisateur.role === 'JOUEUR') {
    const { rows } = await requete(
      `SELECT u.id, u.pseudo, u.role, u.avatar, string_agg(DISTINCT c.nom, ', ') AS detail
       FROM classe_eleve ce JOIN classe c ON c.id = ce.classe_id JOIN utilisateur u ON u.id = c.professeur_id
       WHERE ce.eleve_id = $1 AND u.actif GROUP BY u.id
       UNION ALL
       SELECT u.id, u.pseudo, u.role, u.avatar, c.nom
       FROM classe_eleve moi JOIN classe c ON c.id = moi.classe_id
       JOIN classe_eleve autre ON autre.classe_id = moi.classe_id AND autre.eleve_id <> $1
       JOIN utilisateur u ON u.id = autre.eleve_id
       WHERE moi.eleve_id = $1 AND u.actif
       ORDER BY role DESC, pseudo`,
      [utilisateur.id]
    );
    return rows;
  }
  if (utilisateur.role === 'CREATEUR') {
    const { rows } = await requete(
      `SELECT u.id, u.pseudo, u.role, u.avatar, string_agg(DISTINCT c.nom, ', ') AS detail
       FROM classe c JOIN classe_eleve ce ON ce.classe_id = c.id JOIN utilisateur u ON u.id = ce.eleve_id
       WHERE c.professeur_id = $1 AND u.actif GROUP BY u.id
       UNION ALL
       SELECT id, pseudo, role, avatar, 'Administration' FROM utilisateur WHERE role = 'ADMIN' AND actif`,
      [utilisateur.id]
    );
    return rows;
  }
  const { rows } = await requete(
    `SELECT id, pseudo, role, avatar, CASE role WHEN 'ADMIN' THEN 'Administration' ELSE 'Professeur' END AS detail
     FROM utilisateur WHERE role IN ('CREATEUR', 'ADMIN') AND actif AND id <> $1 ORDER BY role, pseudo`,
    [utilisateur.id]
  );
  return rows;
}

// Un blocage entre les deux, dans un sens ou dans l'autre
export async function bloque(a, b) {
  const { rows } = await requete(
    `SELECT bool_or(bloqueur_id = $1) AS par_moi, bool_or(bloqueur_id = $2) AS par_lui
     FROM blocage WHERE (bloqueur_id = $1 AND bloque_id = $2) OR (bloqueur_id = $2 AND bloque_id = $1)`,
    [a, b]
  );
  return { parMoi: Boolean(rows[0]?.par_moi), parLui: Boolean(rows[0]?.par_lui) };
}

export async function bloquer(bloqueurId, bloqueId, oui) {
  if (oui) {
    await requete('INSERT INTO blocage (bloqueur_id, bloque_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [bloqueurId, bloqueId]);
  } else {
    await requete('DELETE FROM blocage WHERE bloqueur_id = $1 AND bloque_id = $2', [bloqueurId, bloqueId]);
  }
}

// Peut-il écrire à cette personne ?
// Jamais s'il y a un blocage. L'administration écrit à tous. Sinon : si la personne accepte les messages de
// tout le monde ; ou s'ils ont un lien (classe, professeur) ; ou si elle lui a déjà écrit (on répond toujours).
export async function peutEcrire(utilisateur, destinataireId) {
  const b = await bloque(utilisateur.id, destinataireId);
  if (b.parMoi || b.parLui) return false;
  if (utilisateur.role === 'ADMIN') return true;
  const { rows: [dest] } = await requete('SELECT messages_de, role FROM utilisateur WHERE id = $1 AND actif', [destinataireId]);
  if (!dest) return false;
  if (dest.messages_de === 'TOUS') return true;
  if ((await contacts(utilisateur)).some((c) => c.id === destinataireId)) return true;
  const { rows } = await requete(
    'SELECT 1 FROM message WHERE expediteur_id = $2 AND destinataire_id = $1 LIMIT 1',
    [utilisateur.id, destinataireId]
  );
  return rows.length > 0;
}

// Chercher quelqu'un par son pseudo (pour lui écrire) : comptes actifs, sans ceux qui l'ont bloqué,
// ni ceux qui n'acceptent que leur classe (sauf s'ils sont de ses contacts)
export async function rechercher(utilisateur, q) {
  const motif = q.replace(/[\\%_]/g, (x) => `\\${x}`);
  const { rows } = await requete(
    `SELECT u.id, u.pseudo, u.role, u.avatar, u.messages_de
     FROM utilisateur u
     WHERE u.actif AND u.id <> $1 AND u.pseudo ILIKE $2 || '%'
       AND NOT EXISTS (SELECT 1 FROM blocage b WHERE b.bloqueur_id = u.id AND b.bloque_id = $1)
     ORDER BY length(u.pseudo), u.pseudo LIMIT 20`,
    [utilisateur.id, motif]
  );
  const mesContacts = new Set((await contacts(utilisateur)).map((c) => c.id));
  return rows
    .filter((u) => utilisateur.role === 'ADMIN' || u.messages_de === 'TOUS' || mesContacts.has(u.id))
    .slice(0, 10)
    .map(({ messages_de: _, ...u }) => u);
}

// ---------- Les conversations ----------

export async function conversations(utilisateurId) {
  const { rows } = await requete(
    `WITH miens AS (
       SELECT CASE WHEN expediteur_id = $1 THEN destinataire_id ELSE expediteur_id END AS partenaire_id, *
       FROM message WHERE expediteur_id = $1 OR destinataire_id = $1
     )
     SELECT DISTINCT ON (m.partenaire_id) m.partenaire_id AS id, u.pseudo, u.role, u.avatar,
            m.texte AS dernier_texte, m.envoye_le AS dernier_le, m.expediteur_id = $1 AS dernier_de_moi,
            (SELECT count(*)::int FROM message WHERE expediteur_id = m.partenaire_id AND destinataire_id = $1 AND lu_le IS NULL) AS non_lus
     FROM miens m JOIN utilisateur u ON u.id = m.partenaire_id
     ORDER BY m.partenaire_id, m.envoye_le DESC`,
    [utilisateurId]
  );
  return rows.sort((a, b) => new Date(b.dernier_le) - new Date(a.dernier_le));
}

export async function partenaire(id) {
  const { rows } = await requete('SELECT id, pseudo, role, avatar, email, actif FROM utilisateur WHERE id = $1', [id]);
  return rows[0] ?? null;
}

// Les 200 derniers messages entre les deux ; ceux reçus deviennent lus
export async function fil(utilisateurId, partenaireId) {
  await requete(
    'UPDATE message SET lu_le = now() WHERE expediteur_id = $2 AND destinataire_id = $1 AND lu_le IS NULL',
    [utilisateurId, partenaireId]
  );
  const { rows } = await requete(
    `SELECT * FROM (
       SELECT id, texte, envoye_le, lu_le, expediteur_id = $1 AS de_moi FROM message
       WHERE (expediteur_id = $1 AND destinataire_id = $2) OR (expediteur_id = $2 AND destinataire_id = $1)
       ORDER BY envoye_le DESC LIMIT 200
     ) d ORDER BY envoye_le`,
    [utilisateurId, partenaireId]
  );
  return rows;
}

// Envoyer ; renvoie aussi s'il avait déjà des messages non lus de nous (pour ne pas l'inonder d'e-mails)
export async function envoyer(expediteurId, destinataireId, texte) {
  const { rows: [deja] } = await requete(
    'SELECT count(*)::int AS n FROM message WHERE expediteur_id = $1 AND destinataire_id = $2 AND lu_le IS NULL',
    [expediteurId, destinataireId]
  );
  const { rows } = await requete(
    `INSERT INTO message (expediteur_id, destinataire_id, texte) VALUES ($1, $2, $3)
     RETURNING id, texte, envoye_le, lu_le, true AS de_moi`,
    [expediteurId, destinataireId, texte]
  );
  return { message: rows[0], dejaNonLus: deja.n };
}

// Les messages privés non lus (sans ceux des personnes qu'il a bloquées), plus la discussion de sa classe
export async function nonLus(utilisateurId) {
  const { rows } = await requete(
    `SELECT (SELECT count(*)::int FROM message m WHERE m.destinataire_id = $1 AND m.lu_le IS NULL
              AND NOT EXISTS (SELECT 1 FROM blocage b WHERE b.bloqueur_id = $1 AND b.bloque_id = m.expediteur_id))
          + (SELECT count(*)::int FROM classe_eleve ce JOIN message_classe mc ON mc.classe_id = ce.classe_id
             WHERE ce.eleve_id = $1 AND mc.envoye_le > ce.discussion_vue_le AND mc.auteur_id <> $1 AND NOT mc.efface) AS n`,
    [utilisateurId]
  );
  return rows[0].n;
}

// ---------- Les avis à une classe ----------

export async function creerAvis(classeId, auteurId, titre, texte) {
  const { rows } = await requete(
    `INSERT INTO avis_classe (classe_id, auteur_id, titre, texte) VALUES ($1, $2, $3, $4) RETURNING id, titre, texte, cree_le`,
    [classeId, auteurId, titre, texte]
  );
  return rows[0];
}

export async function avisDeLaClasse(classeId) {
  const { rows } = await requete(
    'SELECT id, titre, texte, cree_le FROM avis_classe WHERE classe_id = $1 ORDER BY cree_le DESC LIMIT 50', [classeId]
  );
  return rows;
}

export async function supprimerAvis(classeId, avisId) {
  const { rowCount } = await requete('DELETE FROM avis_classe WHERE id = $1 AND classe_id = $2', [avisId, classeId]);
  return rowCount > 0;
}

export async function courrielsDeLaClasse(classeId) {
  const { rows } = await requete(
    `SELECT u.email, u.pseudo FROM classe_eleve ce JOIN utilisateur u ON u.id = ce.eleve_id WHERE ce.classe_id = $1 AND u.actif`,
    [classeId]
  );
  return rows;
}

// L'élève : les avis de toutes ses classes (nouveau = arrivé depuis sa dernière visite), puis tout est vu
export async function mesAvis(eleveId) {
  const { rows } = await requete(
    `SELECT a.id, a.titre, a.texte, a.cree_le, c.id AS classe_id, c.nom AS classe, u.pseudo AS professeur,
            a.cree_le > ce.avis_vus_le AS nouveau
     FROM avis_classe a
     JOIN classe c ON c.id = a.classe_id
     JOIN classe_eleve ce ON ce.classe_id = c.id AND ce.eleve_id = $1
     JOIN utilisateur u ON u.id = a.auteur_id
     WHERE a.cree_le > ce.ajoute_le - interval '30 days'
     ORDER BY a.cree_le DESC LIMIT 50`,
    [eleveId]
  );
  await requete('UPDATE classe_eleve SET avis_vus_le = now() WHERE eleve_id = $1', [eleveId]);
  return rows;
}

export async function avisNonVus(eleveId) {
  const { rows } = await requete(
    `SELECT count(*)::int AS n FROM avis_classe a JOIN classe_eleve ce ON ce.classe_id = a.classe_id AND ce.eleve_id = $1
     WHERE a.cree_le > ce.avis_vus_le`,
    [eleveId]
  );
  return rows[0].n;
}
