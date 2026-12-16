-- 022 : chrono des sessions pilotées par le professeur.
--   * session.direct_chrono : en mode piloté, la durée de chaque question en secondes (10 par défaut),
--     la même pour toutes les questions ; NULL = sans chrono (la question attend toute la classe).
--     Le professeur peut la changer pendant le test : elle compte à partir de la question suivante.
BEGIN;

ALTER TABLE session ADD COLUMN direct_chrono smallint CHECK (direct_chrono BETWEEN 5 AND 300);

INSERT INTO migration (version) VALUES ('022_chrono_pilote');

COMMIT;
