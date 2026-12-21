-- 038 : les recommandations écrites (un compte recommande un professeur avec un court texte) et la
-- visibilité des quiz : un quiz publié peut devenir privé (mode PRIVE : hors du catalogue, des classements
-- et des pages publiques, toujours utilisable en classe), puis redevenir public sans nouvelle validation.
-- Un examen fermé peut être rendu public : on en fait une copie publique (copie_de), qui passe par la validation.
BEGIN;

ALTER TABLE quiz DROP CONSTRAINT IF EXISTS quiz_mode_check;
ALTER TABLE quiz ADD CONSTRAINT quiz_mode_check CHECK (mode IN ('PUBLIC', 'EXAMEN', 'PRIVE'));
ALTER TABLE quiz ADD COLUMN IF NOT EXISTS copie_de uuid REFERENCES quiz (id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS recommandation (
  id            uuid         PRIMARY KEY DEFAULT uuidv7(),
  professeur_id uuid         NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  auteur_id     uuid         NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  texte         varchar(500) NOT NULL,
  masque        boolean      NOT NULL DEFAULT false,
  cree_le       timestamptz  NOT NULL DEFAULT now(),
  modifie_le    timestamptz  NOT NULL DEFAULT now(),
  UNIQUE (professeur_id, auteur_id),
  CHECK (professeur_id <> auteur_id)
);
CREATE INDEX IF NOT EXISTS recommandation_professeur ON recommandation (professeur_id, cree_le DESC);

INSERT INTO migration (version) VALUES ('038_recommandations_visibilite') ON CONFLICT DO NOTHING;

COMMIT;
