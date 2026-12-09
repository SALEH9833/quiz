INSERT INTO categorie (nom) VALUES
  ('JavaScript'),
  ('Développement web'),
  ('Mathématiques'),
  ('Réseau'),
  ('Cybersécurité')
ON CONFLICT (nom) DO NOTHING;