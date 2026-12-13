-- 014 : ordre des questions
--   * renumérote 1, 2, 3... les questions de chaque quiz (une suppression laissait un trou : 15 questions numérotées jusqu'à 16)
--   * une session choisit si l'ordre des questions est mélangé pour chaque élève ou le même pour tous
BEGIN;

-- UNIQUE (quiz_id, ordre) : on décale d'abord tout, puis on renumérote sans trou
UPDATE question SET ordre = ordre + 100000;
UPDATE question q SET ordre = n.rang
FROM (SELECT id, row_number() OVER (PARTITION BY quiz_id ORDER BY ordre) AS rang FROM question) n
WHERE q.id = n.id;

-- true : chaque élève a son propre ordre (comme avant) ; false : l'ordre du quiz, réponses comprises
ALTER TABLE session ADD COLUMN ordre_aleatoire boolean NOT NULL DEFAULT true;

INSERT INTO migration (version) VALUES ('014_ordre_questions');

COMMIT;
