-- 013 : un professeur demande un compte créateur. Son compte joueur est créé tout de suite ;
-- l'admin accepte (le compte devient CREATEUR) ou refuse, avec un motif.
BEGIN;

CREATE TABLE demande_professeur (
  id             uuid          PRIMARY KEY DEFAULT uuidv7(),
  utilisateur_id uuid          NOT NULL REFERENCES utilisateur(id) ON DELETE CASCADE,
  etablissement  varchar(150)  NOT NULL CHECK (length(trim(etablissement)) >= 2),
  matiere        varchar(100)  NOT NULL CHECK (length(trim(matiere)) >= 2),
  message        varchar(1000) NOT NULL CHECK (length(trim(message)) >= 10),
  lien           varchar(500)  CHECK (lien ~ '^https://'),
  statut         varchar(10)   NOT NULL DEFAULT 'EN_ATTENTE' CHECK (statut IN ('EN_ATTENTE', 'ACCEPTEE', 'REFUSEE')),
  motif_refus    varchar(500),
  cree_le        timestamptz   NOT NULL DEFAULT now(),
  traitee_le     timestamptz,
  traitee_par    uuid          REFERENCES utilisateur(id) ON DELETE SET NULL
);

-- Une seule demande en attente par compte
CREATE UNIQUE INDEX demande_professeur_une_en_attente ON demande_professeur (utilisateur_id) WHERE statut = 'EN_ATTENTE';
CREATE INDEX demande_professeur_statut ON demande_professeur (statut, cree_le);

INSERT INTO migration (version) VALUES ('013_demandes_professeur');

COMMIT;
