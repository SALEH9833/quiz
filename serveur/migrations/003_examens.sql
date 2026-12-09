-- Migration 003 : le mode examen
-- Un examen est un quiz privé (mode EXAMEN) : jamais dans le catalogue ni les classements,
-- ouvert par son créateur sans validation, passé seulement par les élèves qu'il a choisis,
-- sous surveillance : tout écart (autre onglet, autre fenêtre, sortie du plein écran,
-- autre navigateur, page quittée) exclut l'élève et est signalé au professeur.
BEGIN;

ALTER TABLE quiz ADD COLUMN mode varchar(10) NOT NULL DEFAULT 'PUBLIC'
  CHECK (mode IN ('PUBLIC', 'EXAMEN'));

-- Les élèves d'un examen ; « tentatives » : combien de parties il a le droit de commencer
CREATE TABLE examen_eleve (
  quiz_id    uuid        NOT NULL REFERENCES quiz (id) ON DELETE CASCADE,
  eleve_id   uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  tentatives integer     NOT NULL DEFAULT 1 CHECK (tentatives BETWEEN 1 AND 20),
  ajoute_le  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (quiz_id, eleve_id)
);

-- Une partie d'examen interrompue par une exclusion
ALTER TABLE partie ADD COLUMN exclue_le timestamptz;

CREATE TABLE incident (
  id         uuid        PRIMARY KEY DEFAULT uuidv7(),
  partie_id  uuid        NOT NULL REFERENCES partie (id) ON DELETE CASCADE,
  type       varchar(20) NOT NULL CHECK (type IN (
               'ONGLET_CACHE', 'FENETRE_QUITTEE', 'PLEIN_ECRAN_QUITTE',
               'AUTRE_ONGLET', 'PAGE_QUITTEE', 'AUTRE_NAVIGATEUR')),
  survenu_le timestamptz NOT NULL DEFAULT now(),
  vu         boolean     NOT NULL DEFAULT false        -- le professeur l'a-t-il consulté ?
);

CREATE INDEX incident_partie ON incident (partie_id);
CREATE INDEX examen_eleve_eleve ON examen_eleve (eleve_id);

INSERT INTO migration (version) VALUES ('003_examens');

COMMIT;
