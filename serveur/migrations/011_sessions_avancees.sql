-- 011 : v1.3 — sessions : avertissements avant l'exclusion, demande de retour, pause, appareils modifiables,
-- fermeture automatique quand le professeur est parti
BEGIN;

-- Session surveillée : nombre d'avertissements avant l'exclusion (0 = exclusion au premier écart)
ALTER TABLE session ADD COLUMN avertissements smallint NOT NULL DEFAULT 0 CHECK (avertissements BETWEEN 0 AND 2);
-- Pause : les chronos de tous sont gelés depuis ce moment
ALTER TABLE session ADD COLUMN en_pause_le timestamptz;
-- Le dernier signe de vie de la page du professeur : sans nouvelles depuis 2 minutes, la session se ferme
ALTER TABLE session ADD COLUMN hote_vu_le timestamptz NOT NULL DEFAULT now();

-- Un élève exclu peut demander à revenir (une seule fois) ; le professeur accepte ou refuse
ALTER TABLE participant ADD COLUMN retour_demande_le timestamptz;
ALTER TABLE participant ADD COLUMN retour_decision varchar(8) CHECK (retour_decision IN ('ACCEPTE', 'REFUSE'));
ALTER TABLE participant ADD COLUMN reprise_autorisee boolean NOT NULL DEFAULT false;

INSERT INTO migration (version) VALUES ('011_sessions_avancees');

COMMIT;
