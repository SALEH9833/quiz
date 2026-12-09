-- Migration 005 : la salle d'attente des sessions en direct (comme Wayground)
-- Les participants rejoignent la session puis ATTENDENT que le professeur lance le test.
-- Avant le lancement, le professeur peut retirer un participant (doublon, intrus…).
BEGIN;

ALTER TABLE session ADD COLUMN lancee_le timestamptz;     -- NULL = salle d'attente

CREATE TABLE participant (
  id         uuid        PRIMARY KEY DEFAULT uuidv7(),
  session_id uuid        NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  nom        varchar(30) NOT NULL,
  appareil   varchar(10) NOT NULL CHECK (appareil IN ('ORDINATEUR', 'TABLETTE', 'TELEPHONE')),
  rejoint_le timestamptz NOT NULL DEFAULT now(),
  partie_id  uuid        REFERENCES partie (id) ON DELETE SET NULL   -- créée au lancement du test
);

-- Deux participants d'une même session ne peuvent pas avoir le même nom (majuscules comprises)
CREATE UNIQUE INDEX participant_nom ON participant (session_id, lower(nom));

INSERT INTO migration (version) VALUES ('005_salle_attente');

COMMIT;
