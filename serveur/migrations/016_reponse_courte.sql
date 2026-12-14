-- 016 : nouveau type de question « Réponse courte » : l'élève tape un mot.
--   * les réponses de la question sont les réponses ACCEPTÉES (toutes correctes)
--   * reponse_jouee.texte_saisi garde ce que l'élève a tapé
BEGIN;

ALTER TABLE question DROP CONSTRAINT question_type_check;
ALTER TABLE question ADD CONSTRAINT question_type_check
  CHECK (type IN ('QCM_UNIQUE', 'VRAI_FAUX', 'QCM_MULTIPLE', 'REPONSE_COURTE'));

ALTER TABLE reponse_jouee ADD COLUMN texte_saisi varchar(100);

INSERT INTO migration (version) VALUES ('016_reponse_courte');

COMMIT;
