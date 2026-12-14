-- 019 : deux nouveaux types de question.
--   * TROUS (texte à trous) : l'énoncé garde des ___ à la place des mots ; une réponse par trou
--     (rang = numéro du trou, texte = variantes acceptées séparées par |)
--   * SONDAGE : pas de bonne réponse, hors score : reponse_jouee.correcte vaut NULL
--   * texte_saisi plus long : les mots de tous les trous (en JSON)
BEGIN;

ALTER TABLE question DROP CONSTRAINT question_type_check;
ALTER TABLE question ADD CONSTRAINT question_type_check
  CHECK (type IN ('QCM_UNIQUE', 'VRAI_FAUX', 'QCM_MULTIPLE', 'REPONSE_COURTE', 'NUMERIQUE', 'ORDRE', 'TROUS', 'SONDAGE'));

ALTER TABLE reponse_jouee ALTER COLUMN correcte DROP NOT NULL;
ALTER TABLE reponse_jouee ALTER COLUMN texte_saisi TYPE varchar(700);

INSERT INTO migration (version) VALUES ('019_trous_sondage');

COMMIT;
