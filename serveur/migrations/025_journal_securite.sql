-- 025 : le journal de sécurité, pour l'administration : connexions échouées, limites d'essais atteintes,
-- accès refusés à l'espace professeur ou admin, et sondes (adresses que seuls les robots d'attaque visitent).
-- Gardé 30 jours. L'adresse e-mail tentée n'est jamais gardée en entier (masquée).
BEGIN;

CREATE TABLE journal_securite (
  id         bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type       varchar(20)  NOT NULL CHECK (type IN ('CONNEXION_ECHOUEE', 'LIMITE', 'ACCES_REFUSE', 'SONDE')),
  ip         varchar(45),
  methode    varchar(10),
  chemin     varchar(200),
  detail     varchar(200),
  survenu_le timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX journal_securite_date ON journal_securite (survenu_le DESC);
CREATE INDEX journal_securite_ip ON journal_securite (ip, survenu_le DESC);

INSERT INTO migration (version) VALUES ('025_journal_securite');

COMMIT;
