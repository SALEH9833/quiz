-- 023 : les annonces du site, écrites par l'administration (nouveautés, événements, partenaires).
-- Affichées sur l'accueil (« À la une ») et à la place des publicités quand aucune régie n'est configurée.
BEGIN;

CREATE TABLE annonce (
  id       uuid         PRIMARY KEY DEFAULT uuidv7(),
  titre    varchar(80)  NOT NULL CHECK (length(btrim(titre)) >= 3),
  texte    varchar(280) NOT NULL DEFAULT '',
  lien     varchar(500),                     -- https://… ou une page du site (/a-propos) ; NULL = pas de bouton
  bouton   varchar(30),                      -- le texte du bouton (« En savoir plus » par défaut)
  image    varchar(80),                      -- une image envoyée sur le site (/api/v1/images/…)
  active   boolean      NOT NULL DEFAULT true,
  cree_le  timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX annonce_active ON annonce (active, cree_le DESC);

INSERT INTO migration (version) VALUES ('023_annonces');

COMMIT;
