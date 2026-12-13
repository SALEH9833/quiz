-- 012 : v1.3 — un examen privé se rejoint aussi avec un code (ou un lien) d'invitation.
-- L'élève se connecte (ou crée son compte), saisit le code : il est inscrit à l'examen.
BEGIN;

ALTER TABLE quiz ADD COLUMN code_invitation varchar(8) UNIQUE CHECK (code_invitation ~ '^[A-Z2-9]{8}$');
ALTER TABLE quiz ADD COLUMN code_expire_le timestamptz;      -- NULL : valable tant que le professeur ne le désactive pas

INSERT INTO migration (version) VALUES ('012_invitations_examen');

COMMIT;
