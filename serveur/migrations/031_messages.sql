-- 031 : la communication. Le professeur prévient sa classe (« test blanc vendredi ») ; un élève écrit à
-- son professeur, un professeur à l'administration (et chacun répond). Pas de messages entre élèves.
BEGIN;

-- Un avis à toute une classe
CREATE TABLE avis_classe (
  id        uuid          PRIMARY KEY DEFAULT uuidv7(),
  classe_id uuid          NOT NULL REFERENCES classe (id) ON DELETE CASCADE,
  auteur_id uuid          NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  titre     varchar(120)  NOT NULL,
  texte     varchar(2000) NOT NULL,
  cree_le   timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX avis_classe_classe ON avis_classe (classe_id, cree_le DESC);

-- Jusqu'où l'élève a lu les avis de cette classe (le compteur du menu)
ALTER TABLE classe_eleve ADD COLUMN avis_vus_le timestamptz NOT NULL DEFAULT now();

-- Un message d'une personne à une autre ; la conversation, ce sont tous les messages entre les deux
CREATE TABLE message (
  id              uuid          PRIMARY KEY DEFAULT uuidv7(),
  expediteur_id   uuid          NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  destinataire_id uuid          NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  texte           varchar(2000) NOT NULL,
  envoye_le       timestamptz   NOT NULL DEFAULT now(),
  lu_le           timestamptz,
  CHECK (expediteur_id <> destinataire_id)
);
CREATE INDEX message_destinataire ON message (destinataire_id, envoye_le DESC);
CREATE INDEX message_expediteur ON message (expediteur_id, envoye_le DESC);

INSERT INTO migration (version) VALUES ('031_messages');

COMMIT;
