-- 018 : nouveau type de question « Remettre dans l'ordre » : l'élève range des éléments mélangés.
--   * reponse.rang : la place de l'élément dans le BON ordre (1, 2, 3…), seulement pour ce type
--   * reponse_choisie.position : l'ordre dans lequel l'élève a rangé (ou choisi) les réponses
BEGIN;

ALTER TABLE question DROP CONSTRAINT question_type_check;
ALTER TABLE question ADD CONSTRAINT question_type_check
  CHECK (type IN ('QCM_UNIQUE', 'VRAI_FAUX', 'QCM_MULTIPLE', 'REPONSE_COURTE', 'NUMERIQUE', 'ORDRE'));

ALTER TABLE reponse ADD COLUMN rang smallint CHECK (rang BETWEEN 1 AND 6);
ALTER TABLE reponse_choisie ADD COLUMN position smallint;

INSERT INTO migration (version) VALUES ('018_ordre');

COMMIT;
