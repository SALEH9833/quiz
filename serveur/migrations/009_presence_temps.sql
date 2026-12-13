-- 009 : v1.1 — qui est connecté en ce moment, et du temps ajouté pendant une session
BEGIN;

-- Le dernier signe de vie de chaque participant (son navigateur se manifeste toutes les quelques secondes)
ALTER TABLE participant ADD COLUMN vu_le timestamptz NOT NULL DEFAULT now();

-- Le professeur ajoute du temps (+10 s, autant de fois qu'il veut) à la question en cours de chacun
ALTER TABLE session ADD COLUMN temps_ajoute int NOT NULL DEFAULT 0 CHECK (temps_ajoute >= 0);
ALTER TABLE session ADD COLUMN temps_ajoute_le timestamptz;

INSERT INTO migration (version) VALUES ('009_presence_temps');

COMMIT;
