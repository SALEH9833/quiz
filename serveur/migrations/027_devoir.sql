-- 027 : le devoir à la maison. Une session « devoir » est ouverte dès sa création : chaque élève entre
-- avec le code quand il veut et joue à son rythme. Le professeur fixe une date limite (echeance),
-- ou aucune (le devoir reste ouvert jusqu'à ce qu'il le ferme). Après la date limite, on ne commence plus
-- et on ne répond plus, sauf prolongation : pour toute la classe (session.echeance), ou pour un seul
-- élève (participant.echeance, malade ou absent). Un devoir ne se ferme pas quand le professeur s'en va.
BEGIN;

ALTER TABLE session ADD COLUMN devoir boolean NOT NULL DEFAULT false;
ALTER TABLE session ADD COLUMN echeance timestamptz;
ALTER TABLE participant ADD COLUMN echeance timestamptz;

INSERT INTO migration (version) VALUES ('027_devoir');

COMMIT;
