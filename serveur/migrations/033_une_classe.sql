-- 033 : un élève n'a qu'une seule classe. Il ne la quitte pas lui-même : c'est le professeur qui le retire
-- (il peut alors rejoindre une autre classe). Si un élève était déjà dans plusieurs classes, il garde la première.
BEGIN;

DELETE FROM classe_eleve a USING classe_eleve b
WHERE a.eleve_id = b.eleve_id AND (a.ajoute_le, a.classe_id) > (b.ajoute_le, b.classe_id);

CREATE UNIQUE INDEX classe_eleve_une_seule ON classe_eleve (eleve_id);

INSERT INTO migration (version) VALUES ('033_une_classe');

COMMIT;
