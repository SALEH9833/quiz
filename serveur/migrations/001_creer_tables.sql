-- Migration 001 : création des tables de la V1
-- Source : docs/uml/modele-relationnel.puml
BEGIN;

-- Registre des migrations déjà appliquées (maintenabilité)
CREATE TABLE migration (
  version      varchar(50) PRIMARY KEY,
  appliquee_le timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE utilisateur (
  id                 integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pseudo             varchar(30)  NOT NULL UNIQUE,                       -- RG-16
  email              varchar(255) NOT NULL UNIQUE,                       -- RG-16
  mot_de_passe_hache text         NOT NULL,                              -- BNF-01
  role               varchar(10)  NOT NULL DEFAULT 'JOUEUR'
                     CHECK (role IN ('JOUEUR', 'CREATEUR', 'ADMIN')),
  avatar             text,
  actif              boolean      NOT NULL DEFAULT true,                 -- RG-17
  cree_le            timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE categorie (
  id  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom varchar(50) NOT NULL UNIQUE
);

CREATE TABLE quiz (
  id                 integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  createur_id        integer      NOT NULL REFERENCES utilisateur (id),
  categorie_id       integer      NOT NULL REFERENCES categorie (id),
  titre              varchar(120) NOT NULL,
  description        text,
  niveau             varchar(10)  NOT NULL
                     CHECK (niveau IN ('FACILE', 'MOYEN', 'DIFFICILE')),
  temps_par_question integer      NOT NULL DEFAULT 30
                     CHECK (temps_par_question BETWEEN 5 AND 120),
  statut             varchar(10)  NOT NULL DEFAULT 'BROUILLON'
                     CHECK (statut IN ('BROUILLON', 'SOUMIS', 'PUBLIE', 'REFUSE', 'ARCHIVE')),
  motif_refus        text,
  cree_le            timestamptz  NOT NULL DEFAULT now(),
  publie_le          timestamptz,
  CONSTRAINT refus_avec_motif CHECK (statut <> 'REFUSE' OR motif_refus IS NOT NULL)
);

CREATE TABLE question (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quiz_id      integer     NOT NULL REFERENCES quiz (id) ON DELETE CASCADE,
  ordre        integer     NOT NULL CHECK (ordre > 0),
  enonce       text        NOT NULL,
  type         varchar(15) NOT NULL
               CHECK (type IN ('QCM_UNIQUE', 'VRAI_FAUX', 'QCM_MULTIPLE')),
  image        text,
  extrait_code text,
  explication  text,                                                     -- RG-09
  UNIQUE (quiz_id, ordre)
);

CREATE TABLE reponse (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id  integer NOT NULL REFERENCES question (id) ON DELETE CASCADE,
  texte        text    NOT NULL,
  est_correcte boolean NOT NULL DEFAULT false
);

CREATE TABLE partie (
  id                    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quiz_id               integer     NOT NULL REFERENCES quiz (id),
  joueur_id             integer     REFERENCES utilisateur (id),          -- NULL = invité
  score                 integer     NOT NULL DEFAULT 0 CHECK (score >= 0),
  duree_secondes        integer,
  jeton_partage         varchar(32) NOT NULL UNIQUE,                      -- RG-15
  retiree_du_classement boolean     NOT NULL DEFAULT false,               -- BF-A06
  question_envoyee_le   timestamptz,                                      -- RG-13
  commencee_le          timestamptz NOT NULL DEFAULT now(),
  terminee_le           timestamptz
);

CREATE TABLE reponse_jouee (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  partie_id     integer NOT NULL REFERENCES partie (id) ON DELETE CASCADE,
  question_id   integer NOT NULL REFERENCES question (id),
  temps_restant integer NOT NULL CHECK (temps_restant >= 0),
  correcte      boolean NOT NULL,
  points        integer NOT NULL DEFAULT 0 CHECK (points >= 0),
  UNIQUE (partie_id, question_id)                                         -- une réponse par question
);

CREATE TABLE reponse_choisie (
  reponse_jouee_id integer NOT NULL REFERENCES reponse_jouee (id) ON DELETE CASCADE,
  reponse_id       integer NOT NULL REFERENCES reponse (id),
  PRIMARY KEY (reponse_jouee_id, reponse_id)
);

-- Index pour les recherches fréquentes
CREATE INDEX quiz_publics      ON quiz (statut, categorie_id);
CREATE INDEX reponse_question  ON reponse (question_id);
CREATE INDEX partie_joueur     ON partie (joueur_id);
CREATE INDEX partie_classement ON partie (quiz_id, score DESC)
  WHERE retiree_du_classement = false AND joueur_id IS NOT NULL;          -- RG-14

INSERT INTO migration (version) VALUES ('001_creer_tables');

COMMIT;