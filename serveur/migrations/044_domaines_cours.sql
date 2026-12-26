-- 044 : deux catégories communes de plus, pour ranger les cours prêts à importer (Python, JavaScript, SQL)
BEGIN;

INSERT INTO categorie (nom) VALUES ('Programmation'), ('Bases de données') ON CONFLICT DO NOTHING;

INSERT INTO migration (version) VALUES ('044_domaines_cours') ON CONFLICT DO NOTHING;

COMMIT;
