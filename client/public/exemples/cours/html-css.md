TITRE : HTML et CSS, de la première page à la mise en page
RÉSUMÉ : Écrire une page web propre avec HTML, puis l'habiller et la mettre en page avec CSS.
DOMAINE : Développement web
MODULE : HTML et CSS
NIVEAU : FACILE

Une page web, c'est deux langages qui travaillent ensemble : **HTML** dit ce que contient la page (un titre, un paragraphe, une image), **CSS** dit à quoi elle ressemble (couleurs, tailles, disposition).

Dans ce cours, chaque chapitre a un terminal : modifiez le code, cliquez sur Afficher, et regardez le résultat tout de suite.

# La structure d'une page HTML
Niveau : Facile

Une page HTML est faite de **balises** : un nom entre < et >. La plupart vont par deux, une ouvrante et une fermante : <p> … </p>.

```
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <title>Ma page</title>
  </head>
  <body>
    <h1>Bonjour</h1>
    <p>Ceci est ma première page.</p>
  </body>
</html>
```

- head : les informations sur la page (titre de l'onglet, encodage), invisibles dans la page
- body : tout ce qui s'affiche
- h1 à h6 : les titres, du plus important au moins important
- p : un paragraphe

:::astuce
Un seul h1 par page : c'est son titre principal. Les moteurs de recherche et les lecteurs d'écran s'en servent.
:::

:::terminal html
<h1>Bonjour</h1>
<p>Ceci est ma première page.</p>
<h2>Un sous-titre</h2>
<p>Un autre paragraphe.</p>
:::

:::exercice
Ajoutez un deuxième sous-titre « Mes loisirs » suivi d'un paragraphe.
:::

:::solution
<h2>Mes loisirs</h2>
<p>Le football et la programmation.</p>
:::

:::question Dans quelle partie de la page met-on le contenu visible ?
- [ ] head
- [x] body
- [ ] title
--- explication
head contient les informations sur la page (titre de l'onglet, encodage) ; tout ce qui s'affiche va dans body.
:::

:::question Complétez pour écrire un titre principal
<[[h1]]>Bienvenue</[[h1]]>
:::

# Listes, liens et images
Niveau : Facile

- ul : une liste à puces, chaque élément dans un li
- ol : une liste numérotée
- a : un lien, l'adresse dans l'attribut href
- img : une image, l'adresse dans src et une description dans alt

```
<ul>
  <li>HTML</li>
  <li>CSS</li>
</ul>
<a href="https://developer.mozilla.org">La documentation MDN</a>
<img src="photo.jpg" alt="Une salle de classe">
```

:::attention
Toujours un alt sur une image : il est lu aux personnes aveugles et affiché si l'image ne se charge pas.
:::

:::terminal html
<h2>Mes langages</h2>
<ol>
  <li>HTML</li>
  <li>CSS</li>
</ol>
<p>Pour en savoir plus : <a href="https://developer.mozilla.org">MDN</a></p>
:::

:::exercice
Ajoutez JavaScript en troisième position, puis transformez la liste numérotée en liste à puces.
:::

:::solution
Ajoutez <li>JavaScript</li> avant </ol>, puis remplacez <ol> et </ol> par <ul> et </ul>.
:::

:::question Quel attribut donne l'adresse d'un lien ?
- [ ] src
- [x] href
- [ ] alt
--- explication
href pour un lien (a), src pour une image (img), alt pour la description de l'image.
:::

:::question Complétez pour une liste à puces
<[[ul]]>
  <[[li]]>HTML</li>
</ul>
:::

# Habiller la page avec CSS
Niveau : Moyen

Une règle CSS a un **sélecteur** (à qui elle s'applique) et des **déclarations** (propriété : valeur;).

```
h1 { color: teal; }
p { font-size: 18px; line-height: 1.5; }
.important { background: yellow; }
#menu { border: 1px solid gray; }
```

- h1 : toutes les balises h1
- .important : les éléments qui ont class="important"
- #menu : l'élément qui a id="menu" (un seul par page)

:::terminal html
<style>
  body { font-family: sans-serif; background: #f6f1e8; }
  h1 { color: teal; }
  .important { background: yellow; padding: 4px; }
</style>
<h1>Mon CV</h1>
<p>Étudiant en informatique.</p>
<p class="important">Disponible pour un stage de 3 mois.</p>
:::

:::exercice
Mettez les paragraphes en gris foncé (#444) et ajoutez une bordure arrondie à la classe important.
:::

:::solution
p { color: #444; }
.important { border-radius: 8px; }
:::

:::question Quel sélecteur vise les éléments qui ont class="carte" ?
- [ ] #carte
- [x] .carte
- [ ] carte
--- explication
Le point vise une classe, le dièse un identifiant, et un nom seul vise une balise.
:::

:::question Complétez pour mettre les titres en rouge
h1 { [[color]]: red; }
:::

# Le modèle des boîtes
Niveau : Moyen

Chaque élément est une boîte : le **contenu**, puis le **padding** (marge intérieure), la **bordure**, et la **margin** (marge extérieure).

:::terminal html
<style>
  .boite { width: 200px; padding: 20px; border: 4px solid teal; margin: 30px; background: #e8f4f4; }
</style>
<div class="boite">Contenu de la boîte</div>
:::

:::astuce
Ajoutez box-sizing: border-box; pour que width compte aussi le padding et la bordure : les calculs deviennent plus simples.
:::

:::question Dans quel ordre sont les couches d'une boîte, de l'intérieur vers l'extérieur ?
- [ ] margin, bordure, padding, contenu
- [x] contenu, padding, bordure, margin
- [ ] contenu, margin, bordure, padding
--- explication
Le padding est la marge intérieure (entre le contenu et la bordure), la margin la marge extérieure.
:::

# Mettre en page avec Flexbox et Grid
Niveau : Difficile

**Flexbox** range des éléments sur une ligne (ou une colonne) et répartit l'espace. **Grid** dessine une grille en lignes et en colonnes.

:::terminal html
<style>
  .ligne { display: flex; gap: 10px; justify-content: space-between; }
  .grille { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 20px; }
  .ligne div, .grille div { background: teal; color: white; padding: 16px; border-radius: 8px; }
</style>
<div class="ligne"><div>Accueil</div><div>Cours</div><div>Contact</div></div>
<div class="grille"><div>1</div><div>2</div><div>3</div><div>4</div><div>5</div><div>6</div></div>
:::

:::exercice
Passez la grille à 2 colonnes, et centrez les éléments de la ligne au lieu de les écarter.
:::

:::solution
grid-template-columns: repeat(2, 1fr);
justify-content: center;
:::

:::attention
Sur téléphone, une grille de 3 colonnes devient vite trop serrée : on la repasse à 1 colonne avec une règle @media (max-width: 600px).
:::

:::question Quelle propriété range des éléments sur une ligne avec Flexbox ?
- [x] display: flex
- [ ] display: block
- [ ] position: flex
:::

:::question Complétez pour une grille de 3 colonnes égales
.grille { display: grid; grid-template-columns: [[repeat(3, 1fr)|1fr 1fr 1fr]]; }
:::
