-- 024 : arriver après le lancement.
--   * participant.acces : un élève qui entre après le lancement demande l'accès ; le professeur accepte ou refuse.
--     NULL = admis (entré avant le lancement, ou accepté) ; EN_ATTENTE ; REFUSE.
--   * partie.rattrapage_question : en direct, un élève arrivé en retard joue d'abord les questions déjà passées,
--     chacune avec son chrono (question_envoyee_le), puis rejoint la question de la classe.
BEGIN;

ALTER TABLE participant ADD COLUMN acces varchar(10) CHECK (acces IN ('EN_ATTENTE', 'REFUSE'));
ALTER TABLE participant ADD COLUMN acces_demande_le timestamptz;
ALTER TABLE partie ADD COLUMN rattrapage_question uuid REFERENCES question (id) ON DELETE SET NULL;

INSERT INTO migration (version) VALUES ('024_acces_rattrapage');

COMMIT;
