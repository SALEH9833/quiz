-- Migration 002 : les créateurs peuvent proposer des catégories
-- cree_par : qui a créé la catégorie (NULL pour les catégories de départ ou si le compte disparaît).
-- Un créateur ne peut renommer que les siennes ; l'admin peut tout renommer et supprimer.
BEGIN;

ALTER TABLE categorie ADD COLUMN cree_par uuid REFERENCES utilisateur (id) ON DELETE SET NULL;

INSERT INTO migration (version) VALUES ('002_categories_createur');

COMMIT;
