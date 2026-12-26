TITRE : SQL : interroger une base de données
RÉSUMÉ : Lire, filtrer, trier, regrouper et relier des tables avec SQL, sur une vraie base SQLite dans le navigateur.
DOMAINE : Bases de données
MODULE : SQL
NIVEAU : FACILE

Une base de données relationnelle range les informations dans des **tables** : des lignes (les enregistrements) et des colonnes (les champs). SQL est le langage pour les interroger.

Chaque terminal de ce cours contient une petite base d'élèves et de notes, recréée à chaque exécution : vous pouvez tout essayer sans rien casser.

# Lire une table : SELECT
Niveau : Facile

SELECT choisit les colonnes, FROM la table. * veut dire toutes les colonnes.

:::terminal sql
SELECT nom, ville FROM eleve;
--- base
CREATE TABLE eleve (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT, age INTEGER);
INSERT INTO eleve (nom, ville, age) VALUES ('Yasmine', 'Safi', 19), ('Omar', 'Rabat', 21), ('Salma', 'Safi', 20), ('Karim', 'Agadir', 22), ('Lina', 'Rabat', 19);
:::

:::exercice
Affichez toutes les colonnes de la table eleve.
:::

:::solution
SELECT * FROM eleve;
:::

:::question Que veut dire * dans SELECT * FROM eleve ?
- [x] Toutes les colonnes
- [ ] Toutes les tables
- [ ] Multiplier
:::

:::question Complétez pour lire les noms des élèves
[[SELECT]] nom [[FROM]] eleve;
:::

# Filtrer et trier : WHERE, ORDER BY
Niveau : Facile

WHERE garde les lignes qui respectent une condition ; ORDER BY trie (ASC croissant, DESC décroissant) ; LIMIT garde les premières.

:::terminal sql
SELECT nom, age FROM eleve WHERE ville = 'Safi' ORDER BY age DESC;
--- base
CREATE TABLE eleve (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT, age INTEGER);
INSERT INTO eleve (nom, ville, age) VALUES ('Yasmine', 'Safi', 19), ('Omar', 'Rabat', 21), ('Salma', 'Safi', 20), ('Karim', 'Agadir', 22), ('Lina', 'Rabat', 19);
:::

:::astuce
Les textes s'écrivent entre apostrophes simples : 'Safi'. LIKE 'S%' trouve ce qui commence par S.
:::

:::exercice
Affichez les élèves de plus de 19 ans, du plus jeune au plus âgé.
:::

:::solution
SELECT nom, age FROM eleve WHERE age > 19 ORDER BY age ASC;
:::

:::question Comment trier du plus grand au plus petit ?
- [ ] ORDER BY age ASC
- [x] ORDER BY age DESC
- [ ] SORT age DOWN
:::

:::question Complétez pour garder seulement les élèves de Safi
SELECT * FROM eleve [[WHERE]] ville = 'Safi';
:::

# Compter et regrouper : GROUP BY
Niveau : Moyen

Les fonctions d'agrégat résument plusieurs lignes : COUNT, SUM, AVG, MIN, MAX. GROUP BY fait un résumé par groupe ; HAVING filtre les groupes.

:::terminal sql
SELECT ville, COUNT(*) AS eleves, AVG(age) AS age_moyen
FROM eleve
GROUP BY ville
ORDER BY eleves DESC;
--- base
CREATE TABLE eleve (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT, age INTEGER);
INSERT INTO eleve (nom, ville, age) VALUES ('Yasmine', 'Safi', 19), ('Omar', 'Rabat', 21), ('Salma', 'Safi', 20), ('Karim', 'Agadir', 22), ('Lina', 'Rabat', 19);
:::

:::attention
WHERE filtre les lignes avant le regroupement, HAVING filtre les groupes après : COUNT(*) > 1 va dans HAVING.
:::

:::exercice
Affichez seulement les villes qui ont au moins 2 élèves.
:::

:::solution
SELECT ville, COUNT(*) AS eleves FROM eleve GROUP BY ville HAVING COUNT(*) >= 2;
:::

:::question Où met-on la condition COUNT(*) > 1 ?
- [ ] Dans WHERE
- [x] Dans HAVING
- [ ] Dans ORDER BY
--- explication
WHERE filtre les lignes avant le regroupement, HAVING filtre les groupes après.
:::

:::question Complétez pour compter les élèves par ville
SELECT ville, [[COUNT]](*) FROM eleve [[GROUP BY]] ville;
:::

# Relier deux tables : JOIN
Niveau : Moyen

Les notes sont dans une autre table, qui garde l'id de l'élève (une **clé étrangère**). JOIN relie les deux.

:::terminal sql
SELECT e.nom, n.matiere, n.valeur
FROM note n
JOIN eleve e ON e.id = n.eleve_id
ORDER BY e.nom;
--- base
CREATE TABLE eleve (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT, age INTEGER);
INSERT INTO eleve (nom, ville, age) VALUES ('Yasmine', 'Safi', 19), ('Omar', 'Rabat', 21), ('Salma', 'Safi', 20), ('Karim', 'Agadir', 22), ('Lina', 'Rabat', 19);
CREATE TABLE note (id INTEGER PRIMARY KEY, eleve_id INTEGER REFERENCES eleve(id), matiere TEXT, valeur REAL);
INSERT INTO note (eleve_id, matiere, valeur) VALUES (1, 'Réseaux', 15), (1, 'SQL', 17), (2, 'Réseaux', 11), (3, 'SQL', 14), (4, 'Réseaux', 9), (4, 'SQL', 12);
:::

:::exercice
Affichez la moyenne de chaque élève, de la meilleure à la moins bonne.
:::

:::solution
SELECT e.nom, AVG(n.valeur) AS moyenne
FROM note n JOIN eleve e ON e.id = n.eleve_id
GROUP BY e.id ORDER BY moyenne DESC;
:::

:::question Dans la table note, eleve_id est...
- [ ] une clé primaire
- [x] une clé étrangère vers eleve
- [ ] un index unique
:::

:::question Complétez la jointure
SELECT e.nom, n.valeur FROM note n
[[JOIN]] eleve e [[ON]] e.id = n.eleve_id;
:::

# Modifier les données et sous-requêtes
Niveau : Difficile

- INSERT INTO ajoute une ligne, UPDATE modifie, DELETE supprime
- une sous-requête est une requête dans une autre, entre parenthèses
- LEFT JOIN garde aussi les lignes sans correspondance (les élèves sans note)

:::terminal sql
UPDATE note SET valeur = valeur + 1 WHERE matiere = 'Réseaux';
SELECT e.nom, COUNT(n.id) AS nb_notes
FROM eleve e LEFT JOIN note n ON n.eleve_id = e.id
GROUP BY e.id;
--- base
CREATE TABLE eleve (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT, age INTEGER);
INSERT INTO eleve (nom, ville, age) VALUES ('Yasmine', 'Safi', 19), ('Omar', 'Rabat', 21), ('Salma', 'Safi', 20), ('Karim', 'Agadir', 22), ('Lina', 'Rabat', 19);
CREATE TABLE note (id INTEGER PRIMARY KEY, eleve_id INTEGER REFERENCES eleve(id), matiere TEXT, valeur REAL);
INSERT INTO note (eleve_id, matiere, valeur) VALUES (1, 'Réseaux', 15), (1, 'SQL', 17), (2, 'Réseaux', 11), (3, 'SQL', 14), (4, 'Réseaux', 9), (4, 'SQL', 12);
:::

:::attention
Un UPDATE ou un DELETE sans WHERE touche toutes les lignes de la table. Écrivez d'abord le SELECT avec le même WHERE pour vérifier.
:::

:::exercice
Avec une sous-requête, affichez les notes supérieures à la moyenne de toutes les notes.
:::

:::solution
SELECT * FROM note WHERE valeur > (SELECT AVG(valeur) FROM note);
:::

:::question Que se passe-t-il avec DELETE FROM note; (sans WHERE) ?
- [ ] Rien, il faut un WHERE
- [ ] La table note est supprimée
- [x] Toutes les lignes de la table note sont effacées
:::

:::question Complétez pour augmenter toutes les notes de SQL d'un point
[[UPDATE]] note [[SET]] valeur = valeur + 1 WHERE matiere = 'SQL';
:::
