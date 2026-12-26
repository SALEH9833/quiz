-- 043 : des cours rangés par domaine (une catégorie commune : Programmation, Réseaux…), puis par module,
-- et découpés en chapitres. Chaque chapitre a son niveau (du plus facile au plus difficile), son texte
-- (avec exercices et solutions à déplier) et, s'il veut, un mini-quiz pour vérifier ce qu'on a compris.
BEGIN;

ALTER TABLE cours ADD COLUMN IF NOT EXISTS categorie_id uuid REFERENCES categorie (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS cours_categorie ON cours (categorie_id);

CREATE TABLE IF NOT EXISTS chapitre (
  id       uuid           PRIMARY KEY DEFAULT uuidv7(),
  cours_id uuid           NOT NULL REFERENCES cours (id) ON DELETE CASCADE,
  ordre    smallint       NOT NULL,
  titre    varchar(120)   NOT NULL,
  niveau   varchar(10)    NOT NULL DEFAULT 'FACILE' CHECK (niveau IN ('FACILE', 'MOYEN', 'DIFFICILE')),
  contenu  varchar(20000) NOT NULL DEFAULT '',
  quiz_id  uuid           REFERENCES quiz (id) ON DELETE SET NULL,
  UNIQUE (cours_id, ordre)
);
CREATE INDEX IF NOT EXISTS chapitre_quiz ON chapitre (quiz_id);

INSERT INTO migration (version) VALUES ('043_cours_chapitres') ON CONFLICT DO NOTHING;

COMMIT;
