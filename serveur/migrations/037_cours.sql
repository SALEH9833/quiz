-- 037 : les cours. Un professeur écrit un cours (titre, résumé, module, niveau, image, contenu) et lui
-- attache ses quiz publics pour s'entraîner. Il le publie lui-même ; l'administration peut le masquer.
BEGIN;

CREATE TABLE IF NOT EXISTS cours (
  id            uuid          PRIMARY KEY DEFAULT uuidv7(),
  professeur_id uuid          NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  titre         varchar(120)  NOT NULL,
  resume        varchar(300)  NOT NULL DEFAULT '',
  module        varchar(100)  NOT NULL,
  niveau        varchar(10)   NOT NULL DEFAULT 'FACILE' CHECK (niveau IN ('FACILE', 'MOYEN', 'DIFFICILE')),
  image         varchar(80),
  contenu       varchar(30000) NOT NULL DEFAULT '',
  publie        boolean       NOT NULL DEFAULT false,
  masque        boolean       NOT NULL DEFAULT false,
  cree_le       timestamptz   NOT NULL DEFAULT now(),
  modifie_le    timestamptz   NOT NULL DEFAULT now(),
  publie_le     timestamptz
);
CREATE INDEX IF NOT EXISTS cours_publies ON cours (publie_le DESC) WHERE publie AND NOT masque;
CREATE INDEX IF NOT EXISTS cours_professeur ON cours (professeur_id);

CREATE TABLE IF NOT EXISTS cours_quiz (
  cours_id uuid     NOT NULL REFERENCES cours (id) ON DELETE CASCADE,
  quiz_id  uuid     NOT NULL REFERENCES quiz (id) ON DELETE CASCADE,
  ordre    smallint NOT NULL,
  PRIMARY KEY (cours_id, quiz_id)
);

INSERT INTO migration (version) VALUES ('037_cours') ON CONFLICT DO NOTHING;

COMMIT;
