-- 021 : les images des questions (et le réglage « retardataires » des sessions, plus bas), envoyées depuis l'ordinateur ou le téléphone du professeur.
-- Gardées dans la base (le disque de l'hébergeur est effacé à chaque déploiement), petites :
-- le navigateur les réduit avant l'envoi (1 Mo au plus).
BEGIN;

CREATE TABLE image (
  id          uuid         PRIMARY KEY DEFAULT uuidv7(),
  createur_id uuid         NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  type        varchar(20)  NOT NULL CHECK (type IN ('image/png', 'image/jpeg', 'image/webp')),
  donnees     bytea        NOT NULL CHECK (octet_length(donnees) <= 1048576),
  cree_le     timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX image_createur ON image (createur_id);

-- Session : une fois le test lancé, personne de nouveau n'entre, sauf si le professeur accepte les retardataires
ALTER TABLE session ADD COLUMN retardataires boolean NOT NULL DEFAULT false;

INSERT INTO migration (version) VALUES ('021_images');

COMMIT;
