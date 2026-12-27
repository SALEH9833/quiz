-- 046 : la langue de chaque compte (fr, en ou ar), pour lui écrire ses e-mails dans sa langue.
-- Elle suit la langue choisie sur le site : mise à jour quand le compte utilise le site dans une autre langue.
BEGIN;

ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS langue varchar(2) NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en', 'ar'));

INSERT INTO migration (version) VALUES ('046_langue') ON CONFLICT DO NOTHING;
COMMIT;
