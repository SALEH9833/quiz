-- 017 : nouveau type de question « Numérique » : l'élève tape un nombre.
--   * la question a UNE réponse : la valeur attendue (texte, ex. 3.14)
--   * question.marge : l'écart accepté (0 = valeur exacte), seulement pour ce type
--   * reponse_jouee.texte_saisi garde le nombre tapé (comme la réponse courte)
BEGIN;

ALTER TABLE question DROP CONSTRAINT question_type_check;
ALTER TABLE question ADD CONSTRAINT question_type_check
  CHECK (type IN ('QCM_UNIQUE', 'VRAI_FAUX', 'QCM_MULTIPLE', 'REPONSE_COURTE', 'NUMERIQUE'));

ALTER TABLE question ADD COLUMN marge numeric
  CONSTRAINT question_marge_check CHECK (marge IS NULL OR (marge >= 0 AND type = 'NUMERIQUE'));

INSERT INTO migration (version) VALUES ('017_numerique');

COMMIT;
