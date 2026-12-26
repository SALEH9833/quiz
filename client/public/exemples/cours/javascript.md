TITRE : JavaScript pas à pas
RÉSUMÉ : Variables, conditions, boucles, fonctions, tableaux et objets, puis le code asynchrone.
DOMAINE : Programmation
MODULE : JavaScript
NIVEAU : FACILE

JavaScript est le langage des pages web : il réagit aux clics, change la page, parle aux serveurs. Il tourne aussi côté serveur avec Node.js.

Chaque chapitre a un terminal : écrivez du code, cliquez sur Exécuter (ou Ctrl + Entrée), et lisez ce que console.log affiche.

# Variables et types
Niveau : Facile

Une **variable** garde une valeur sous un nom.

- const : une valeur qu'on ne réassigne pas (à utiliser par défaut)
- let : une valeur qui va changer
- les types de base : nombre (12, 3.5), chaîne ("Safi"), booléen (true, false), null, undefined

```
const ville = "Safi";
let age = 20;
age = age + 1;
console.log(ville, age);   // Safi 21
```

:::terminal js
const prenom = "Yasmine";
let age = 19;
age = age + 1;
console.log(prenom + " a " + age + " ans");
--- attendu
Yasmine a 20 ans
:::

:::astuce
Les gabarits sont plus lisibles que les + : `${prenom} a ${age} ans`, entre accents graves.
:::

:::exercice
Changez le prénom et l'âge, puis affichez la même phrase avec un gabarit.
:::

# Conditions
Niveau : Facile

if exécute un bloc seulement si la condition est vraie ; else sinon.

- comparer : === (égal), !== (différent), <, >, <=, >=
- combiner : && (et), || (ou), ! (non)

:::terminal js
const note = 14;
if (note >= 16) {
  console.log("Très bien");
} else if (note >= 10) {
  console.log("Admis");
} else {
  console.log("Ajourné");
}
--- attendu
Admis
:::

:::attention
Utilisez === et non == : == convertit les types avant de comparer, et "0" == 0 vaut true.
:::

# Boucles et tableaux
Niveau : Moyen

Un **tableau** est une liste de valeurs : [10, 15, 8]. Une **boucle** répète un bloc.

:::terminal js
const notes = [12, 15, 9, 17];
let total = 0;
for (const n of notes) {
  total += n;
}
console.log("Moyenne :", total / notes.length);
--- attendu
Moyenne : 13.25
:::

:::exercice
Affichez seulement les notes supérieures ou égales à 10, une par ligne.
:::

:::solution
for (const n of notes) {
  if (n >= 10) console.log(n);
}
:::

:::astuce
Les tableaux ont des méthodes très pratiques : notes.filter((n) => n >= 10), notes.map((n) => n * 2), notes.reduce((a, n) => a + n, 0).
:::

# Fonctions et objets
Niveau : Moyen

Une **fonction** regroupe des instructions et renvoie un résultat. Un **objet** regroupe des valeurs nommées.

:::terminal js
function mention(note) {
  if (note >= 16) return "Très bien";
  if (note >= 14) return "Bien";
  if (note >= 12) return "Assez bien";
  return "Passable";
}
const eleve = { nom: "Omar", note: 15 };
console.log(eleve.nom, ":", mention(eleve.note));
--- attendu
Omar : Bien
:::

:::exercice
Écrivez une fonction carre(n) qui renvoie n * n, et affichez carre(7).
:::

:::solution
const carre = (n) => n * n;
console.log(carre(7));   // 49
:::

# Le code asynchrone
Niveau : Difficile

Certaines opérations prennent du temps (lire un fichier, interroger un serveur). JavaScript ne bloque pas : il continue et revient quand le résultat est prêt. Une **promesse** représente ce résultat futur ; await attend qu'elle soit tenue.

:::terminal js
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

console.log("Début");
await attendre(500);
console.log("Une demi-seconde plus tard");
--- attendu
Début
Une demi-seconde plus tard
:::

:::attention
Une promesse peut échouer : entourez le await d'un try { … } catch (e) { … } pour traiter l'erreur.
:::

:::exercice
Écrivez une fonction async compteARebours() qui affiche 3, 2, 1, puis « Partez ! », avec une demi-seconde entre chaque.
:::

:::solution
async function compteARebours() {
  for (let i = 3; i >= 1; i--) {
    console.log(i);
    await attendre(500);
  }
  console.log("Partez !");
}
await compteARebours();
:::
