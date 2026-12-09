-- 007 : les sessions non surveillées signalent aussi les écarts (sans exclure), et les tentatives de copie sont notées
ALTER TABLE incident DROP CONSTRAINT incident_type_check;
ALTER TABLE incident ADD CONSTRAINT incident_type_check CHECK (type IN (
  'ONGLET_CACHE', 'FENETRE_QUITTEE', 'PLEIN_ECRAN_QUITTE',
  'AUTRE_ONGLET', 'PAGE_QUITTEE', 'AUTRE_NAVIGATEUR', 'COPIE'));
-- L'écart qui a causé l'exclusion (les autres ne sont que des alertes)
ALTER TABLE incident ADD COLUMN exclusion boolean NOT NULL DEFAULT false;
UPDATE incident SET exclusion = true WHERE type <> 'COPIE';

INSERT INTO migration (version) VALUES ('007_alertes');
