-- Migration 004 : les sessions en direct (comme Wayground / Quizizz)
-- Le professeur lance une session à partir d'un de ses quiz : un code à 6 chiffres, un lien, un QR code.
-- Les participants la rejoignent SANS compte, avec un simple nom, chacun à son rythme.
-- Le professeur choisit les appareils autorisés et, s'il le veut, la même surveillance qu'un examen.
BEGIN;

CREATE TABLE session (
  id         uuid        PRIMARY KEY DEFAULT uuidv7(),
  quiz_id    uuid        NOT NULL REFERENCES quiz (id) ON DELETE CASCADE,
  hote_id    uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  code       char(6)     NOT NULL CHECK (code ~ '^[0-9]{6}$'),
  surveillee boolean     NOT NULL DEFAULT false,
  appareils  varchar(10)[] NOT NULL DEFAULT ARRAY['ORDINATEUR', 'TABLETTE', 'TELEPHONE']::varchar(10)[]
             CHECK (cardinality(appareils) > 0
                    AND appareils <@ ARRAY['ORDINATEUR', 'TABLETTE', 'TELEPHONE']::varchar(10)[]),
  ouverte    boolean     NOT NULL DEFAULT true,
  creee_le   timestamptz NOT NULL DEFAULT now(),
  fermee_le  timestamptz
);

-- Un code ne désigne qu'une seule session OUVERTE à la fois
CREATE UNIQUE INDEX session_code_ouverte ON session (code) WHERE ouverte;
CREATE INDEX session_hote ON session (hote_id);

ALTER TABLE partie ADD COLUMN session_id  uuid REFERENCES session (id) ON DELETE CASCADE;
ALTER TABLE partie ADD COLUMN participant varchar(30);     -- le nom tapé en rejoignant la session
ALTER TABLE partie ADD COLUMN appareil    varchar(10);     -- ORDINATEUR, TABLETTE ou TELEPHONE
CREATE INDEX partie_session ON partie (session_id);

INSERT INTO migration (version) VALUES ('004_sessions');

COMMIT;
