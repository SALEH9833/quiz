-- 034 : sans compte, un visiteur peut réagir à une annonce et la commenter (il est reconnu par un cookie
-- « visiteur », un identifiant au hasard). Et une nouvelle table : les avis sur le site, avec une note
-- de 1 à 5 étoiles, publiés sur l'accueil après validation par l'administration.
BEGIN;

-- Réactions : une personne connectée OU un visiteur
ALTER TABLE reaction_annonce DROP CONSTRAINT IF EXISTS reaction_annonce_pkey;
ALTER TABLE reaction_annonce ALTER COLUMN utilisateur_id DROP NOT NULL;
ALTER TABLE reaction_annonce ADD COLUMN IF NOT EXISTS visiteur uuid;
ALTER TABLE reaction_annonce ADD CONSTRAINT reaction_annonce_qui CHECK (num_nonnulls(utilisateur_id, visiteur) = 1);
CREATE UNIQUE INDEX IF NOT EXISTS reaction_annonce_utilisateur ON reaction_annonce (annonce_id, utilisateur_id) WHERE utilisateur_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reaction_annonce_visiteur ON reaction_annonce (annonce_id, visiteur) WHERE visiteur IS NOT NULL;

-- Commentaires : un compte, ou un visiteur avec le nom qu'il a choisi
ALTER TABLE commentaire_annonce ALTER COLUMN auteur_id DROP NOT NULL;
ALTER TABLE commentaire_annonce ADD COLUMN IF NOT EXISTS visiteur uuid;
ALTER TABLE commentaire_annonce ADD COLUMN IF NOT EXISTS nom varchar(40);
ALTER TABLE commentaire_annonce ADD CONSTRAINT commentaire_annonce_qui CHECK (num_nonnulls(auteur_id, visiteur) = 1);

-- Les avis sur le site
CREATE TABLE IF NOT EXISTS avis (
  id        uuid         PRIMARY KEY DEFAULT uuidv7(),
  note      smallint     NOT NULL CHECK (note BETWEEN 1 AND 5),
  texte     varchar(500) NOT NULL,
  auteur_id uuid         REFERENCES utilisateur (id) ON DELETE CASCADE,
  visiteur  uuid,
  nom       varchar(40),
  publie    boolean      NOT NULL DEFAULT false,
  cree_le   timestamptz  NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(auteur_id, visiteur) = 1)
);
CREATE INDEX IF NOT EXISTS avis_publies ON avis (cree_le DESC) WHERE publie;

INSERT INTO migration (version) VALUES ('034_visiteurs_avis') ON CONFLICT DO NOTHING;

COMMIT;
