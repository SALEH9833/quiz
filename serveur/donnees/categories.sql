INSERT INTO categorie (nom) VALUES
  ('JavaScript'),
  ('Développement web'),
  ('Mathématiques'),
  ('Réseau'),
  ('Cybersécurité'),
  ('Programmation'),
  ('Bases de données')
ON CONFLICT DO NOTHING;   -- les catégories communes (cree_par NULL)