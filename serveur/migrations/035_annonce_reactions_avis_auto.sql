-- 035 : l'administration choisit, pour chaque annonce, si on peut réagir et commenter ou si c'est
-- seulement une information. Et les avis sont désormais publiés tout de suite : l'administration
-- les relit après coup et retire ceux qui ne vont pas.
BEGIN;

ALTER TABLE annonce ADD COLUMN IF NOT EXISTS reactions boolean NOT NULL DEFAULT true;

ALTER TABLE avis ALTER COLUMN publie SET DEFAULT true;
ALTER TABLE avis ADD COLUMN IF NOT EXISTS vu boolean NOT NULL DEFAULT false;
UPDATE avis SET vu = true WHERE publie;

INSERT INTO migration (version) VALUES ('035_annonce_reactions_avis_auto') ON CONFLICT DO NOTHING;

COMMIT;
