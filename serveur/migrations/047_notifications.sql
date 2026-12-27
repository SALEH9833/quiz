-- 047 : les notifications (Web Push). Un compte peut recevoir des notifications sur chacun de ses appareils
-- (téléphone, ordinateur) ; il choisit les types qu'il veut recevoir.
--   abonnement_push : un appareil abonné (l'adresse du service de notification et ses clés de chiffrement)
--   utilisateur.notifications : les types choisis (tous par défaut)
BEGIN;

CREATE TABLE IF NOT EXISTS abonnement_push (
  id             uuid          PRIMARY KEY DEFAULT uuidv7(),
  utilisateur_id uuid          NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  endpoint       varchar(1000) NOT NULL UNIQUE,
  p256dh         varchar(200)  NOT NULL,
  auth           varchar(100)  NOT NULL,
  cree_le        timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS abonnement_push_utilisateur ON abonnement_push (utilisateur_id);

ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS notifications text[] NOT NULL
  DEFAULT '{MESSAGE,CLASSE,EXAMEN,ABONNEMENT,COMPTE}';

INSERT INTO migration (version) VALUES ('047_notifications') ON CONFLICT DO NOTHING;
COMMIT;
