-- 041 : une image pour chaque réponse d'un QCM ou d'un sondage (« choisissez le bon schéma »).
-- Comme pour les questions, l'image est envoyée sur l'application (table image) ; avec une image,
-- le texte de la réponse peut rester vide.
BEGIN;

ALTER TABLE reponse ADD COLUMN IF NOT EXISTS image varchar(80);

INSERT INTO migration (version) VALUES ('041_images_reponses') ON CONFLICT DO NOTHING;

COMMIT;
