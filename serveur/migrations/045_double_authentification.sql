-- 045 : double authentification (TOTP) : en plus du mot de passe, un code à 6 chiffres d'une application.
--   deux_facteurs_secret   : la clé, chiffrée (AES-256-GCM) ; remplie dès la préparation, active après le premier code juste
--   deux_facteurs_actif    : la double authentification est demandée à chaque connexion
--   deux_facteurs_dernier_pas : le dernier code accepté (un même code ne sert pas deux fois)
--   deux_facteurs_secours  : les empreintes des codes de secours encore utilisables
BEGIN;

ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS deux_facteurs_secret varchar(200);
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS deux_facteurs_actif boolean NOT NULL DEFAULT false;
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS deux_facteurs_dernier_pas bigint;
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS deux_facteurs_secours text[] NOT NULL DEFAULT '{}';

INSERT INTO migration (version) VALUES ('045_double_authentification') ON CONFLICT DO NOTHING;

COMMIT;
