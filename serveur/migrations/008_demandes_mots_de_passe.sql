-- 008 : demandes de suppression de catégorie (créateur → admin) et mot de passe oublié
BEGIN;

-- Un créateur ne supprime pas une catégorie : il le demande, l'admin décide
ALTER TABLE categorie
  ADD COLUMN suppression_demandee_par uuid REFERENCES utilisateur (id) ON DELETE SET NULL,
  ADD COLUMN suppression_demandee_le timestamptz;

-- Mot de passe oublié : un lien à usage unique. On ne garde que l'empreinte SHA-256 du jeton,
-- jamais le jeton lui-même (une fuite de la base ne permet pas de réinitialiser un compte).
CREATE TABLE reinitialisation (
  id             uuid        PRIMARY KEY DEFAULT uuidv7(),
  utilisateur_id uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  empreinte      char(64)    NOT NULL UNIQUE,
  cree_le        timestamptz NOT NULL DEFAULT now(),
  expire_le      timestamptz NOT NULL,
  utilise_le     timestamptz
);
CREATE INDEX reinitialisation_utilisateur ON reinitialisation (utilisateur_id);

-- Après une réinitialisation, les sessions ouvertes avant ne valent plus rien
ALTER TABLE utilisateur ADD COLUMN mot_de_passe_change_le timestamptz;

INSERT INTO migration (version) VALUES ('008_demandes_mots_de_passe');

COMMIT;
