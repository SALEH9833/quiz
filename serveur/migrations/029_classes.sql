-- 029 : les classes. Le professeur regroupe ses élèves (avec un compte) dans des classes :
-- par un code d'invitation que l'élève entre, ou en important une liste (prénom, nom, e-mail).
-- Un élève importé sans compte en reçoit un, avec un lien pour choisir son mot de passe.
BEGIN;

CREATE TABLE classe (
  id              uuid        PRIMARY KEY DEFAULT uuidv7(),
  professeur_id   uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  nom             varchar(60) NOT NULL,
  code_invitation char(8)     UNIQUE,                                  -- NULL : on n'entre plus par code
  cree_le         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (professeur_id, nom)
);

CREATE TABLE classe_eleve (
  classe_id   uuid        NOT NULL REFERENCES classe (id) ON DELETE CASCADE,
  eleve_id    uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  prenom      varchar(50),                                              -- tels qu'importés (pour le professeur)
  nom         varchar(50),
  compte_cree boolean     NOT NULL DEFAULT false,                       -- le compte a été créé par l'import
  ajoute_le   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (classe_id, eleve_id)
);
CREATE INDEX classe_eleve_eleve ON classe_eleve (eleve_id);

INSERT INTO migration (version) VALUES ('029_classes');

COMMIT;
