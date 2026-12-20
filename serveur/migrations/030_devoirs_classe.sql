-- 030 : un devoir donné à une classe. Seuls les élèves de la classe, connectés à leur compte, le font ;
-- chaque élève de la classe a sa ligne dès que le devoir est donné (le professeur voit qui ne l'a pas
-- commencé, et peut prolonger pour lui). La note va dans le dossier de l'élève.
BEGIN;

ALTER TABLE session ADD COLUMN classe_id uuid REFERENCES classe (id) ON DELETE SET NULL;
ALTER TABLE participant ADD COLUMN eleve_id uuid REFERENCES utilisateur (id) ON DELETE SET NULL;
CREATE UNIQUE INDEX participant_eleve ON participant (session_id, eleve_id) WHERE eleve_id IS NOT NULL;
CREATE INDEX session_classe ON session (classe_id) WHERE classe_id IS NOT NULL;

INSERT INTO migration (version) VALUES ('030_devoirs_classe');

COMMIT;
