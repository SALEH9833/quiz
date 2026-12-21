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
    `SELECT u.id, u.pseudo, u.avatar, u.email, u.actif, ce.prenom, ce.nom, ce.ajoute_le, ce.compte_cree,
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
      // Un élève n'a qu'une classe : déjà dans une autre, il n'est pas déplacé
      const { rows: [ailleurs] } = await c.query(
        'SELECT c.nom FROM classe_eleve ce JOIN classe c ON c.id = ce.classe_id WHERE ce.eleve_id = $1 AND ce.classe_id <> $2', [compte.id, classeId]
      );
      if (ailleurs) { resultats.push({ ...e, erreur: `déjà dans la classe « ${ailleurs.nom} » (un élève n'a qu'une classe)` }); continue; }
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

// La classe de l'élève (il n'en a qu'une), ou null
export async function classeDeLEleve(eleveId) {
  const { rows } = await requete(
    `SELECT c.id, c.nom, u.pseudo AS professeur FROM classe_eleve ce JOIN classe c ON c.id = ce.classe_id
     JOIN utilisateur u ON u.id = c.professeur_id WHERE ce.eleve_id = $1`,
    [eleveId]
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
    `SELECT c.id, c.nom, u.pseudo AS professeur, u.avatar AS avatar_professeur, ce.ajoute_le,
            (SELECT count(*)::int FROM classe_eleve WHERE classe_id = c.id) AS nombre_eleves
     FROM classe_eleve ce JOIN classe c ON c.id = ce.classe_id JOIN utilisateur u ON u.id = c.professeur_id
     WHERE ce.eleve_id = $1 ORDER BY ce.ajoute_le DESC`,
    [eleveId]
  );
  return rows;
}


// ---------- Devoirs donnés à une classe ----------

// Le nom d'un élève dans un devoir : « Amina Benali », sinon son pseudo (30 caractères au plus)
const NOM_ELEVE = `left(COALESCE(NULLIF(trim(concat_ws(' ', ce.prenom, ce.nom)), ''), u.pseudo), 30)`;

// Donner le devoir : une ligne par élève de la classe (pas encore de partie). Un homonyme : son pseudo en plus.
export async function inscrireClasseAuDevoir(sessionId, classeId, c) {
  await c.query(
    `INSERT INTO participant (session_id, nom, appareil, eleve_id)
     SELECT $1, CASE WHEN count(*) OVER (PARTITION BY lower(${NOM_ELEVE})) > 1
                     THEN left(${NOM_ELEVE}, 30 - length(u.pseudo) - 3) || ' (' || u.pseudo || ')'
                     ELSE ${NOM_ELEVE} END,
            'ORDINATEUR', u.id
     FROM classe_eleve ce JOIN utilisateur u ON u.id = ce.eleve_id
     WHERE ce.classe_id = $2 AND u.actif`,
    [sessionId, classeId]
  );
}

// L'élève ouvre un devoir de sa classe : sa ligne (créée s'il est arrivé dans la classe après)
export async function participantEleve(sessionId, eleveId, appareil) {
  return transaction(async (c) => {
    const { rows: [existant] } = await c.query(
      'UPDATE participant SET appareil = $3, vu_le = now() WHERE session_id = $1 AND eleve_id = $2 RETURNING id', [sessionId, eleveId, appareil]
    );
    if (existant) return existant.id;
    const { rows: [nom] } = await c.query(
      `SELECT ${NOM_ELEVE} AS nom, u.pseudo FROM classe_eleve ce JOIN utilisateur u ON u.id = ce.eleve_id
       JOIN session s ON s.classe_id = ce.classe_id WHERE s.id = $1 AND ce.eleve_id = $2`,
      [sessionId, eleveId]
    );
    const { rows: [nouveau] } = await c.query(
      `INSERT INTO participant (session_id, nom, appareil, eleve_id)
       VALUES ($1, CASE WHEN EXISTS (SELECT 1 FROM participant WHERE session_id = $1 AND lower(nom) = lower($2))
                        THEN left($2, 30 - length($4) - 3) || ' (' || $4 || ')' ELSE $2 END, $3, $5)
       RETURNING id`,
      [sessionId, nom.nom, appareil, nom.pseudo, eleveId]
    );
    return nouveau.id;
  });
}

// Le devoir (session) d'une classe de l'élève, par son identifiant
export async function devoirDeLEleve(sessionId, eleveId) {
  const { rows } = await requete(
    `SELECT s.id, s.code, s.ouverte, s.devoir, s.classe_id
     FROM session s JOIN classe_eleve ce ON ce.classe_id = s.classe_id AND ce.eleve_id = $2
     WHERE s.id = $1`,
    [sessionId, eleveId]
  );
  return rows[0] ?? null;
}

// Les devoirs de mes classes : à faire (ouverts) et rendus, avec ma date limite et ma note
export async function mesDevoirs(eleveId) {
  const { rows } = await requete(
    `SELECT s.id, s.code, s.ouverte, s.creee_le, z.titre, c.nom AS classe, u.pseudo AS professeur,
            CASE WHEN s.echeance IS NOT NULL THEN GREATEST(s.echeance, pa.echeance) END AS echeance,
            COALESCE(s.echeance IS NOT NULL AND GREATEST(s.echeance, pa.echeance) < now(), false) AS delai_depasse,
            (SELECT count(*)::int FROM question WHERE quiz_id = z.id) AS nombre_questions,
            (SELECT COALESCE(sum(temps), 0)::int FROM question WHERE quiz_id = z.id) AS duree_totale,
            p.id AS partie_id, p.terminee_le, p.exclue_le, p.score,
            (SELECT COALESCE(sum(qb.bareme), 0)::float8 FROM reponse_jouee rjb JOIN question qb ON qb.id = rjb.question_id
             WHERE rjb.partie_id = p.id AND rjb.correcte) AS points_obtenus,
            (SELECT COALESCE(sum(bareme), 0)::float8 FROM question WHERE quiz_id = z.id AND type <> 'SONDAGE') AS points_total
     FROM session s
     JOIN classe c ON c.id = s.classe_id
     JOIN classe_eleve ce ON ce.classe_id = c.id AND ce.eleve_id = $1
     JOIN quiz z ON z.id = s.quiz_id
     JOIN utilisateur u ON u.id = s.hote_id
     LEFT JOIN participant pa ON pa.session_id = s.id AND pa.eleve_id = $1
     LEFT JOIN partie p ON p.id = pa.partie_id
     WHERE s.devoir
     ORDER BY s.ouverte DESC, s.creee_le DESC
     LIMIT 100`,
    [eleveId]
  );
  return rows;
}

// Le tableau de notes d'une classe : ses devoirs (colonnes) et, pour chaque élève, sa note de chacun
export async function devoirsDeLaClasse(classeId) {
  const { rows } = await requete(
    `SELECT s.id, z.titre, s.creee_le, s.ouverte, s.echeance,
            (SELECT COALESCE(sum(bareme), 0)::float8 FROM question WHERE quiz_id = z.id AND type <> 'SONDAGE') AS points_total
     FROM session s JOIN quiz z ON z.id = s.quiz_id
     WHERE s.classe_id = $1 AND s.devoir
     ORDER BY s.creee_le`,
    [classeId]
  );
  return rows;
}

export async function notesDeLaClasse(classeId) {
  const { rows } = await requete(
    `SELECT pa.session_id, pa.eleve_id, p.terminee_le, p.exclue_le, p.score,
            (SELECT COALESCE(sum(qb.bareme), 0)::float8 FROM reponse_jouee rjb JOIN question qb ON qb.id = rjb.question_id
             WHERE rjb.partie_id = p.id AND rjb.correcte) AS points_obtenus
     FROM participant pa
     JOIN session s ON s.id = pa.session_id
     JOIN partie p ON p.id = pa.partie_id
     WHERE s.classe_id = $1 AND s.devoir AND pa.eleve_id IS NOT NULL`,
    [classeId]
  );
  return rows;
}
