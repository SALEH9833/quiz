-- 026 : le barème. Chaque question vaut un nombre de points choisi par le professeur (1 par défaut),
-- pour pondérer selon la difficulté. La note de l'élève = la somme des points des questions justes,
-- sur la somme des points du quiz (un sondage ne compte pas), et ramenée sur 20.
-- Le score du jeu (100 points + bonus de rapidité) ne change pas : le barème sert à la note.
-- (IF NOT EXISTS, ON CONFLICT : la première version de ce fichier oubliait de s'enregistrer dans « migration » ;
-- une base où la colonne existe déjà repasse ici sans erreur et l'enregistre enfin)
BEGIN;

ALTER TABLE question
  ADD COLUMN IF NOT EXISTS bareme numeric(5, 2) NOT NULL DEFAULT 1 CHECK (bareme >= 0 AND bareme <= 100);

INSERT INTO migration (version) VALUES ('026_bareme') ON CONFLICT (version) DO NOTHING;

COMMIT;
