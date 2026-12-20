-- 032 : sur une annonce du site, chaque personne connectée peut mettre « j'aime » ou « je n'aime pas »
-- (une seule réaction, qu'elle peut changer) et laisser des commentaires. L'auteur efface les siens,
-- l'administration efface ceux de tout le monde (modération).
BEGIN;

CREATE TABLE reaction_annonce (
  annonce_id     uuid        NOT NULL REFERENCES annonce (id) ON DELETE CASCADE,
  utilisateur_id uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  valeur         smallint    NOT NULL CHECK (valeur IN (-1, 1)),
  le             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (annonce_id, utilisateur_id)
);

CREATE TABLE commentaire_annonce (
  id         uuid          PRIMARY KEY DEFAULT uuidv7(),
  annonce_id uuid          NOT NULL REFERENCES annonce (id) ON DELETE CASCADE,
  auteur_id  uuid          NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  texte      varchar(1000) NOT NULL,
  cree_le    timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX commentaire_annonce_annonce ON commentaire_annonce (annonce_id, cree_le);

INSERT INTO migration (version) VALUES ('032_annonces_reactions');

COMMIT;
