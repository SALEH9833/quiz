-- 013 : un professeur demande un compte. Rien n'est créé avant la décision de l'admin.
-- Acceptée : le compte CREATEUR est créé (ou le compte joueur de cet e-mail le devient : un seul compte par personne)
-- et un lien d'activation, envoyé par e-mail, permet au professeur de confirmer que c'est lui et de choisir son mot de passe.
BEGIN;

-- Une première version de cette table a pu être créée en développement (013_demandes_professeur) : on repart de zéro
DROP TABLE IF EXISTS demande_professeur;
DELETE FROM migration WHERE version = '013_demandes_professeur';

CREATE TABLE demande_professeur (
  id             uuid          PRIMARY KEY DEFAULT uuidv7(),
  pseudo         varchar(30)   NOT NULL CHECK (pseudo ~ '^[A-Za-z0-9_]{3,30}$'),
  email          varchar(255)  NOT NULL CHECK (email = lower(email)),
  utilisateur_id uuid          REFERENCES utilisateur (id) ON DELETE SET NULL,   -- le compte créé ou promu
  compte_cree    boolean       NOT NULL DEFAULT false,                           -- true : créé à l'acceptation (à activer)
  etablissement  varchar(150)  NOT NULL CHECK (length(trim(etablissement)) >= 2),
  matiere        varchar(100)  NOT NULL CHECK (length(trim(matiere)) >= 2),
  message        varchar(1000) NOT NULL CHECK (length(trim(message)) >= 10),
  lien           varchar(500)  CHECK (lien ~ '^https://'),
  statut         varchar(10)   NOT NULL DEFAULT 'EN_ATTENTE' CHECK (statut IN ('EN_ATTENTE', 'ACCEPTEE', 'REFUSEE')),
  motif_refus    varchar(500),
  cree_le        timestamptz   NOT NULL DEFAULT now(),
  traitee_le     timestamptz,
  traitee_par    uuid          REFERENCES utilisateur (id) ON DELETE SET NULL
);

-- Une seule demande en attente par adresse e-mail
CREATE UNIQUE INDEX demande_professeur_une_en_attente ON demande_professeur (email) WHERE statut = 'EN_ATTENTE';
CREATE INDEX demande_professeur_statut ON demande_professeur (statut, cree_le);

INSERT INTO migration (version) VALUES ('013_professeurs');

COMMIT;
