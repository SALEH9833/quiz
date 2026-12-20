-- 028 : le mode essai. Le professeur joue son propre quiz (même en brouillon, même un examen) pour vérifier
-- que tout fonctionne avant de le lancer. Une partie d'essai ne compte nulle part (statistiques, rapports,
-- classements) et s'efface toute seule après quelques heures.
BEGIN;

ALTER TABLE partie ADD COLUMN essai boolean NOT NULL DEFAULT false;

INSERT INTO migration (version) VALUES ('028_essai');

COMMIT;
