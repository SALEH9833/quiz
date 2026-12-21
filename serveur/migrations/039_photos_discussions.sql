-- 039 : les discussions entre élèves.
-- Messages privés : chacun peut écrire à tout le monde (recherche par pseudo), sauf si la personne a choisi
-- « ma classe seulement » (messages_de) ou l'a bloqué. On peut signaler un message à l'administration.
-- Discussion de classe : un fil commun aux élèves d'une classe et à leur professeur, qui peut la fermer
-- et effacer un message. (La photo de profil réutilise la colonne avatar et la table image.)
BEGIN;

ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS messages_de varchar(10) NOT NULL DEFAULT 'TOUS'
  CHECK (messages_de IN ('TOUS', 'CLASSE'));

CREATE TABLE IF NOT EXISTS blocage (
  bloqueur_id uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  bloque_id   uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  cree_le     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bloqueur_id, bloque_id),
  CHECK (bloqueur_id <> bloque_id)
);
CREATE INDEX IF NOT EXISTS blocage_bloque ON blocage (bloque_id);

ALTER TABLE classe ADD COLUMN IF NOT EXISTS discussion_ouverte boolean NOT NULL DEFAULT true;
ALTER TABLE classe_eleve ADD COLUMN IF NOT EXISTS discussion_vue_le timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS message_classe (
  id        uuid          PRIMARY KEY DEFAULT uuidv7(),
  classe_id uuid          NOT NULL REFERENCES classe (id) ON DELETE CASCADE,
  auteur_id uuid          NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  texte     varchar(2000) NOT NULL,
  envoye_le timestamptz   NOT NULL DEFAULT now(),
  efface    boolean       NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS message_classe_fil ON message_classe (classe_id, envoye_le DESC);

CREATE TABLE IF NOT EXISTS signalement (
  id                uuid         PRIMARY KEY DEFAULT uuidv7(),
  auteur_id         uuid         NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  message_id        uuid         REFERENCES message (id) ON DELETE CASCADE,
  message_classe_id uuid         REFERENCES message_classe (id) ON DELETE CASCADE,
  motif             varchar(300) NOT NULL,
  traite            boolean      NOT NULL DEFAULT false,
  cree_le           timestamptz  NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(message_id, message_classe_id) = 1),
  UNIQUE (auteur_id, message_id),
  UNIQUE (auteur_id, message_classe_id)
);

INSERT INTO migration (version) VALUES ('039_photos_discussions') ON CONFLICT DO NOTHING;

COMMIT;
