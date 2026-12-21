-- 036 : le profil public d'un professeur (bio, matière, établissement, contact qu'il choisit de montrer)
-- et les abonnements : un compte suit un professeur, voit ses nouveaux quiz dans son fil,
-- et reçoit un e-mail à chaque nouveau quiz publié s'il le veut.
BEGIN;

ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS bio varchar(500);
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS matiere varchar(100);
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS etablissement varchar(150);
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS contact_courriel varchar(255);
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS contact_whatsapp varchar(20);
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS contact_lien varchar(500);
ALTER TABLE utilisateur ADD COLUMN IF NOT EXISTS profil_public boolean NOT NULL DEFAULT true;

-- Les professeurs déjà acceptés reprennent la matière et l'établissement de leur demande
UPDATE utilisateur u
SET matiere = d.matiere, etablissement = d.etablissement
FROM (
  SELECT DISTINCT ON (utilisateur_id) utilisateur_id, matiere, etablissement
  FROM demande_professeur WHERE statut = 'ACCEPTEE' AND utilisateur_id IS NOT NULL
  ORDER BY utilisateur_id, traitee_le DESC NULLS LAST
) d
WHERE u.id = d.utilisateur_id AND u.matiere IS NULL;

CREATE TABLE IF NOT EXISTS abonnement (
  abonne_id     uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  professeur_id uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
  courriels     boolean     NOT NULL DEFAULT true,
  cree_le       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (abonne_id, professeur_id),
  CHECK (abonne_id <> professeur_id)
);
CREATE INDEX IF NOT EXISTS abonnement_professeur ON abonnement (professeur_id);

INSERT INTO migration (version) VALUES ('036_profils_abonnements') ON CONFLICT DO NOTHING;

COMMIT;
