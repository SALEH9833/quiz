TITRE : Python pour débuter
RÉSUMÉ : Les bases de Python : variables, conditions, boucles, listes, fonctions et dictionnaires, jusqu'aux exceptions.
DOMAINE : Programmation
MODULE : Python
NIVEAU : FACILE

Python est un langage simple à lire, très utilisé pour apprendre, pour les données, l'automatisation et la cybersécurité.

Le terminal de chaque chapitre fait tourner du vrai Python dans votre navigateur. La première exécution charge Python : comptez quelques secondes.

# Variables et affichage
Niveau : Facile

Pas de mot-clé pour déclarer : on écrit le nom, = et la valeur. print affiche.

:::terminal python
prenom = "Salma"
age = 20
print(prenom, "a", age, "ans")
print(f"Dans 5 ans, {prenom} aura {age + 5} ans")
--- attendu
Salma a 20 ans
Dans 5 ans, Salma aura 25 ans
:::

- int : un entier (20), float : un nombre à virgule (3.5), str : un texte ("Safi"), bool : True ou False
- type(x) donne le type d'une valeur

:::astuce
La chaîne f"…" (f-string) insère des valeurs entre accolades : c'est la façon la plus lisible de construire un texte.
:::

:::question Quel est le type de la valeur 3.5 ?
- [ ] int
- [x] float
- [ ] str
:::

:::question Complétez pour afficher Bonjour
[[print]]("Bonjour")
:::

# Conditions et indentation
Niveau : Facile

En Python, ce sont les **espaces au début de la ligne** (l'indentation) qui délimitent un bloc, pas des accolades.

:::terminal python
temperature = 31
if temperature > 30:
    print("Il fait chaud")
elif temperature > 15:
    print("Il fait bon")
else:
    print("Il fait frais")
--- attendu
Il fait chaud
:::

:::attention
Mélanger tabulations et espaces provoque une IndentationError : gardez 4 espaces partout.
:::

:::exercice
Écrivez un programme qui affiche « pair » ou « impair » pour n = 7. (Indice : n % 2 donne le reste de la division par 2.)
:::

:::solution
n = 7
if n % 2 == 0:
    print("pair")
else:
    print("impair")
:::

:::question En Python, qu'est-ce qui délimite le bloc d'un if ?
- [ ] Les accolades { }
- [x] L'indentation (les espaces au début des lignes)
- [ ] Le mot end
:::

:::question Complétez la condition
if age >= 18[[:]]
    print("majeur")
[[else]]:
    print("mineur")
:::

# Boucles et listes
Niveau : Moyen

Une **liste** garde plusieurs valeurs dans l'ordre. for parcourt une liste ; range(n) donne 0, 1, …, n - 1.

:::terminal python
notes = [12, 15, 9, 17]
for n in notes:
    print(n, "admis" if n >= 10 else "ajourné")
print("Moyenne :", sum(notes) / len(notes))
--- attendu
12 admis
15 admis
9 ajourné
17 admis
Moyenne : 13.25
:::

:::exercice
Avec range, affichez la table de multiplication de 7, de 7 x 1 à 7 x 10.
:::

:::solution
for i in range(1, 11):
    print(f"7 x {i} = {7 * i}")
:::

:::question Que donne list(range(3)) ?
- [ ] [1, 2, 3]
- [x] [0, 1, 2]
- [ ] [0, 1, 2, 3]
--- explication
range(n) commence à 0 et s'arrête juste avant n.
:::

:::question Complétez pour avoir le nombre d'éléments de la liste
taille = [[len]](notes)
:::

# Fonctions et dictionnaires
Niveau : Moyen

def définit une fonction. Un **dictionnaire** associe des clés à des valeurs.

:::terminal python
def mention(note):
    if note >= 16:
        return "Très bien"
    if note >= 14:
        return "Bien"
    return "Passable"

eleves = {"Omar": 15, "Lina": 17, "Karim": 11}
for nom, note in eleves.items():
    print(nom, mention(note))
--- attendu
Omar Bien
Lina Très bien
Karim Passable
:::

:::exercice
Ajoutez « Yasmine » avec la note 13 au dictionnaire, puis affichez le nombre d'élèves.
:::

:::solution
eleves["Yasmine"] = 13
print(len(eleves))   # 4
:::

:::question Comment ajouter la clé "Lina" avec la valeur 17 au dictionnaire eleves ?
- [x] eleves["Lina"] = 17
- [ ] eleves.add("Lina", 17)
- [ ] eleves + {"Lina": 17}
:::

:::question Complétez pour définir une fonction
[[def]] carre(n):
    return n * n
:::

# Erreurs et exceptions
Niveau : Difficile

Quand une opération échoue, Python lève une **exception**. try / except permet de la rattraper au lieu de tout arrêter.

:::terminal python
def diviser(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return "division par zéro impossible"

print(diviser(10, 2))
print(diviser(5, 0))
--- attendu
5.0
division par zéro impossible
:::

:::astuce
Rattrapez une exception précise (ValueError, KeyError…) plutôt que toutes : sinon, vous cachez aussi les vraies erreurs de votre code.
:::

:::exercice
Écrivez une fonction lire_age(texte) qui renvoie int(texte), ou -1 si le texte n'est pas un nombre. Testez-la avec "20" et "vingt".
:::

:::solution
def lire_age(texte):
    try:
        return int(texte)
    except ValueError:
        return -1

print(lire_age("20"), lire_age("vingt"))   # 20 -1
:::

:::question Quelle exception lève int("vingt") ?
- [ ] ZeroDivisionError
- [x] ValueError
- [ ] KeyError
:::

:::question Complétez pour rattraper l'erreur
[[try]]:
    x = 10 / 0
[[except]] ZeroDivisionError:
    print("impossible")
:::
