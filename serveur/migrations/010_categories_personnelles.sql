-- 010 : v1.2 — chaque professeur a SES catégories
-- Catégories communes (cree_par NULL, gérées par l'admin) + catégories personnelles de chaque créateur.
-- Un créateur supprime directement les siennes : ses quiz passent dans « Sans catégorie » (categorie_id NULL).
BEGIN;

ALTER TABLE quiz ALTER COLUMN categorie_id DROP NOT NULL;
ALTER TABLE quiz DROP CONSTRAINT quiz_categorie_id_fkey;
ALTER TABLE quiz ADD CONSTRAINT quiz_categorie_id_fkey
  FOREIGN KEY (categorie_id) REFERENCES categorie (id) ON DELETE SET NULL;

-- Deux professeurs peuvent avoir chacun une catégorie « Révisions » ; un même propriétaire, non
ALTER TABLE categorie DROP CONSTRAINT categorie_nom_key;
CREATE UNIQUE INDEX categorie_nom_proprietaire
  ON categorie (COALESCE(cree_par, '00000000-0000-0000-0000-000000000000'::uuid), lower(nom));

-- Plus de demande de suppression à l'admin
ALTER TABLE categorie DROP COLUMN suppression_demandee_par, DROP COLUMN suppression_demandee_le;

INSERT INTO migration (version) VALUES ('010_categories_personnelles');

COMMIT;
