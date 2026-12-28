-- Chacun à son rythme : l'ordre des questions est un choix du professeur.
-- Par défaut, l'ordre du quiz, le même pour tous ; ou mélangé pour chaque élève.
-- Les sessions déjà créées gardent leur comportement d'avant (mélangé).
BEGIN;
ALTER TABLE session ADD COLUMN IF NOT EXISTS questions_melangees boolean NOT NULL DEFAULT false;
UPDATE session SET questions_melangees = true WHERE ordre_aleatoire;
INSERT INTO migration (version) VALUES ('048_ordre_questions') ON CONFLICT DO NOTHING;
COMMIT;
