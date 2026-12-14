-- 020 : sessions en direct pilotées par le professeur, et l'heure de chaque réponse.
--   * session.direct_pilote : la correction et le classement restent affichés jusqu'à ce que le
--     professeur passe à la suite (sinon, ils avancent tout seuls après quelques secondes)
--   * reponse_jouee.repondue_le : pour montrer au professeur, un instant, qui vient de répondre juste ou faux
BEGIN;

ALTER TABLE session ADD COLUMN direct_pilote boolean NOT NULL DEFAULT false;
ALTER TABLE reponse_jouee ADD COLUMN repondue_le timestamptz NOT NULL DEFAULT now();

INSERT INTO migration (version) VALUES ('020_session_pilotee');

COMMIT;
