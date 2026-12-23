-- 040 : publication directe : le professeur publie lui-même son quiz, après une vérification automatique.
-- L'administration ne valide plus avant (elle peut retirer un quiz après coup, avec un motif).
-- Les quiz qui attendaient une validation redeviennent des brouillons : leur professeur les publie
-- quand il veut, et la vérification leur dit s'il reste quelque chose à corriger.
BEGIN;

UPDATE quiz SET statut = 'BROUILLON', publie_le = NULL WHERE statut = 'SOUMIS';

INSERT INTO migration (version) VALUES ('040_publication_directe') ON CONFLICT DO NOTHING;

COMMIT;
