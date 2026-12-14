-- 015 : le temps se règle question par question, et la session « même ordre pour tous » se joue en direct
BEGIN;

-- Chaque question a son temps (30 s par défaut) ; les questions existantes gardent le temps de leur quiz
ALTER TABLE question ADD COLUMN temps smallint NOT NULL DEFAULT 30 CHECK (temps BETWEEN 5 AND 300);
UPDATE question q SET temps = z.temps_par_question FROM quiz z WHERE z.id = q.quiz_id;
ALTER TABLE quiz DROP COLUMN temps_par_question;

-- Session en direct (ordre_aleatoire = false) : toute la classe et le professeur sont sur la même question.
--   direct_rang  : la question en cours (son ordre dans le quiz)
--   direct_phase : QUESTION (on répond), CORRECTION (bonne réponse affichée), CLASSEMENT (le top 5)
--   direct_debut : début de la phase ; direct_fin : fin du chrono de la question (le +10 s la recule)
ALTER TABLE session ADD COLUMN direct_rang smallint;
ALTER TABLE session ADD COLUMN direct_phase varchar(10) CHECK (direct_phase IN ('QUESTION', 'CORRECTION', 'CLASSEMENT'));
ALTER TABLE session ADD COLUMN direct_debut timestamptz;
ALTER TABLE session ADD COLUMN direct_fin timestamptz;

INSERT INTO migration (version) VALUES ('015_temps_par_question');

COMMIT;
