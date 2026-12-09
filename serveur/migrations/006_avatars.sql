-- 006 : un personnage pour chaque participant d'une session en direct, et des réactions dans la salle d'attente
ALTER TABLE participant
  ADD COLUMN avatar smallint NOT NULL DEFAULT floor(random() * 10000)::smallint CHECK (avatar BETWEEN 0 AND 9999),
  ADD COLUMN reaction varchar(10),
  ADD COLUMN reaction_le timestamptz;

INSERT INTO migration (version) VALUES ('006_avatars');
