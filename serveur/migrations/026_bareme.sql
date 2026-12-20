-- 026 : le barème. Chaque question vaut un nombre de points choisi par le professeur (1 par défaut),
-- pour pondérer selon la difficulté. La note de l'élève = la somme des points des questions justes,
-- sur la somme des points du quiz (un sondage ne compte pas), et ramenée sur 20.
-- Le score du jeu (100 points + bonus de rapidité) ne change pas : le barème sert à la note.
BEGIN;

ALTER TABLE question
  ADD COLUMN bareme numeric(5, 2) NOT NULL DEFAULT 1 CHECK (bareme >= 0 AND bareme <= 100);

COMMIT;
