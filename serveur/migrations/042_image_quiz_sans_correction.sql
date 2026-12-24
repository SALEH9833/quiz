-- 042 : une image commune à tout le quiz (montrée au-dessus de chaque question, par exemple un schéma
-- ou un texte à lire), et un déroulé de session « chacun à son rythme, sans correction » : l'élève
-- avance seul, sans voir s'il a juste ni ses points pendant le quiz.
BEGIN;

ALTER TABLE quiz ADD COLUMN IF NOT EXISTS image varchar(80);
ALTER TABLE session ADD COLUMN IF NOT EXISTS sans_correction boolean NOT NULL DEFAULT false;

INSERT INTO migration (version) VALUES ('042_image_quiz_sans_correction') ON CONFLICT DO NOTHING;

COMMIT;
