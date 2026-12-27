import { requete, transaction } from '../../db.js';
import { pointsObtenus, pointsTotal } from '../bareme.js';

// Jamais le haché du mot de passe dans ce qui sort de la base, sauf pour la connexion
const COLONNES_PUBLIQUES = 'id, pseudo, email, role, avatar, actif, cree_le, messages_de, deux_facteurs_actif, langue';

export async function creerUtilisateur({ pseudo, email, motDePasseHache, role = 'JOUEUR' }) {
  const { rows } = await requete(
    `INSERT INTO utilisateur (pseudo, email, mot_de_passe_hache, role)
     VALUES ($1, $2, $3, $4)
     RETURNING ${COLONNES_PUBLIQUES}`,
    [pseudo, email, motDePasseHache, role]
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
export async function trouverParIdAvecHache(id) {
  const { rows } = await requete(
    `SELECT ${COLONNES_PUBLIQUES}, mot_de_passe_hache FROM utilisateur WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

// Les noms de colonnes viennent de cette liste fixe, jamais de la requête du navigateur
const COLONNES_MODIFIABLES = {
  pseudo: 'pseudo',
  email: 'email',
  avatar: 'avatar',
  messagesDe: 'messages_de',
  motDePasseHache: 'mot_de_passe_hache',
};

// champs : seulement ceux à changer, ex. { pseudo: 'x' } ou { avatar: null }
export async function modifierUtilisateur(id, champs) {
  const cles = Object.keys(champs).filter((c) => Object.hasOwn(COLONNES_MODIFIABLES, c));
  const affectations = cles.map((c, i) => `${COLONNES_MODIFIABLES[c]} = $${i + 2}`);
  const { rows } = await requete(
    `UPDATE utilisateur SET ${affectations.join(', ')} WHERE id = $1 RETURNING ${COLONNES_PUBLIQUES}`,
    [id, ...cles.map((c) => champs[c])]
  );
  return rows[0];
}

// BF-P10 : les parties terminées du joueur, les plus récentes d'abord
export async function listerPartiesDuJoueur(joueurId) {
  const { rows } = await requete(
    `SELECT p.id, p.score, p.duree_secondes, p.terminee_le, p.jeton_partage, p.retiree_du_classement,
            z.id AS quiz_id, z.titre AS quiz,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte) AS bonnes_reponses,
            (SELECT count(*)::int FROM reponse_jouee WHERE partie_id = p.id AND correcte IS NOT NULL) AS nombre_questions,
            ${pointsObtenus('p')}, ${pointsTotal('p.quiz_id')}
     FROM partie p
     JOIN quiz z ON z.id = p.quiz_id
     WHERE p.joueur_id = $1 AND p.terminee_le IS NOT NULL AND z.mode <> 'EXAMEN' AND p.session_id IS NULL   -- examens et sessions à part
     ORDER BY p.terminee_le DESC
     LIMIT 50`,
    [joueurId]
  );
  return rows;
}

// Pour la session : l'utilisateur et la date du dernier changement de mot de passe par réinitialisation
export async function trouverPourSession(id) {
  const { rows } = await requete(
    `SELECT ${COLONNES_PUBLIQUES}, mot_de_passe_change_le,
            -- L'élève : sa classe (il n'en a qu'une) ; null pour un joueur sans classe
            (SELECT json_build_object('id', c.id, 'nom', c.nom, 'professeur', p.pseudo)
             FROM classe_eleve ce JOIN classe c ON c.id = ce.classe_id JOIN utilisateur p ON p.id = c.professeur_id
             WHERE ce.eleve_id = utilisateur.id) AS classe
     FROM utilisateur WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

// ---------- Mot de passe oublié ----------
export async function creerReinitialisation(utilisateurId, empreinte, minutes) {
  const { rows } = await requete(
    `INSERT INTO reinitialisation (utilisateur_id, empreinte, expire_le)
     VALUES ($1, $2, now() + make_interval(mins => $3)) RETURNING expire_le`,
    [utilisateurId, empreinte, minutes]
  );
  return rows[0].expire_le;
}

// Utilise le lien : nouveau mot de passe, lien grillé, et tous les autres liens de ce compte aussi
export async function utiliserReinitialisation(empreinte, motDePasseHache) {
  return transaction(async (c) => {
    const { rows: [lien] } = await c.query(
      `SELECT r.id, r.utilisateur_id FROM reinitialisation r JOIN utilisateur u ON u.id = r.utilisateur_id
       WHERE r.empreinte = $1 AND r.utilise_le IS NULL AND r.expire_le > now() AND u.actif
       FOR UPDATE OF r`,
      [empreinte]
    );
    if (!lien) return null;
    await c.query(
      'UPDATE utilisateur SET mot_de_passe_hache = $2, mot_de_passe_change_le = now() WHERE id = $1',
      [lien.utilisateur_id, motDePasseHache]
    );
    await c.query(
      'UPDATE reinitialisation SET utilise_le = now() WHERE utilisateur_id = $1 AND utilise_le IS NULL',
      [lien.utilisateur_id]
    );
    return lien.utilisateur_id;
  });
}

// ---------- Double authentification ----------

export async function deuxFacteurs(id) {
  const { rows } = await requete(
    `SELECT id, email, actif, deux_facteurs_secret, deux_facteurs_actif, deux_facteurs_dernier_pas, deux_facteurs_secours
     FROM utilisateur WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

// Préparer : une nouvelle clé, pas encore active (tant que le premier code n'a pas été donné)
export async function preparerDeuxFacteurs(id, secretChiffre) {
  await requete(
    `UPDATE utilisateur SET deux_facteurs_secret = $2, deux_facteurs_dernier_pas = NULL
     WHERE id = $1 AND NOT deux_facteurs_actif`,
    [id, secretChiffre]
  );
}

export async function activerDeuxFacteurs(id, pas, empreintes) {
  const { rowCount } = await requete(
    `UPDATE utilisateur SET deux_facteurs_actif = true, deux_facteurs_dernier_pas = $2, deux_facteurs_secours = $3
     WHERE id = $1 AND NOT deux_facteurs_actif AND deux_facteurs_secret IS NOT NULL`,
    [id, pas, empreintes]
  );
  return rowCount > 0;
}

export async function desactiverDeuxFacteurs(id) {
  await requete(
    `UPDATE utilisateur SET deux_facteurs_actif = false, deux_facteurs_secret = NULL, deux_facteurs_dernier_pas = NULL,
            deux_facteurs_secours = '{}' WHERE id = $1`,
    [id]
  );
}

// Un code accepté : on retient son pas, sauf si un autre appel l'a déjà utilisé (deux requêtes en même temps)
export async function retenirPas(id, pas) {
  const { rowCount } = await requete(
    `UPDATE utilisateur SET deux_facteurs_dernier_pas = $2
     WHERE id = $1 AND (deux_facteurs_dernier_pas IS NULL OR deux_facteurs_dernier_pas < $2)`,
    [id, pas]
  );
  return rowCount > 0;
}

// Un code de secours sert une seule fois : on le retire de la liste (et seulement s'il y est encore)
export async function utiliserSecours(id, empreinte) {
  const { rowCount } = await requete(
    `UPDATE utilisateur SET deux_facteurs_secours = array_remove(deux_facteurs_secours, $2)
     WHERE id = $1 AND $2 = ANY (deux_facteurs_secours)`,
    [id, empreinte]
  );
  return rowCount > 0;
}

export async function remplacerSecours(id, empreintes) {
  await requete('UPDATE utilisateur SET deux_facteurs_secours = $2 WHERE id = $1 AND deux_facteurs_actif', [id, empreintes]);
}

// La langue du compte suit celle du site : ses e-mails partent dans cette langue
export async function changerLangue(id, langue) {
  await requete('UPDATE utilisateur SET langue = $2 WHERE id = $1 AND langue <> $2', [id, langue]);
}
