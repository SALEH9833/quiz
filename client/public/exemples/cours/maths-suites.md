TITRE : Les suites numériques
RÉSUMÉ : Suites arithmétiques et géométriques, sommes, sens de variation et limites, avec des calculs en Python.
DOMAINE : Mathématiques
MODULE : Analyse
NIVEAU : MOYEN

Une suite est une liste infinie de nombres, numérotés : u0, u1, u2… On les rencontre partout : épargne, population, algorithmes.

Les terminaux Python servent à calculer les premiers termes et à vérifier vos résultats.

# Définir une suite
Niveau : Facile

Deux façons de définir une suite :

- **explicite** : un en fonction de n, par exemple un = 3n + 1, donc u0 = 1, u1 = 4, u2 = 7
- **par récurrence** : le premier terme et le passage d'un terme au suivant, par exemple u0 = 2 et un+1 = 2un - 1

:::terminal python
u = 2
for n in range(6):
    print(f"u{n} = {u}")
    u = 2 * u - 1
--- attendu
u0 = 2
u1 = 3
u2 = 5
u3 = 9
u4 = 17
u5 = 33
:::

:::exercice
Calculez à la main les 4 premiers termes de vn = n² - n, puis vérifiez avec Python.
:::

:::solution
v0 = 0, v1 = 0, v2 = 2, v3 = 6. En Python : print([n * n - n for n in range(4)])
:::

:::question Si un = 2n + 3, que vaut u4 ?
- [ ] 8
- [x] 11
- [ ] 14
:::

:::question Avec u0 = 1 et un+1 = un + 5, complétez
u1 = [[6]] et u2 = [[11]]
:::

# Suites arithmétiques
Niveau : Facile

On ajoute toujours le même nombre r, la **raison** : un+1 = un + r.

- terme général : un = u0 + n × r
- somme des termes de u0 à un : (n + 1) × (u0 + un) / 2

:::exercice
u0 = 5 et r = 3. Calculez u10, puis la somme de u0 à u10.
:::

:::solution
u10 = 5 + 10 × 3 = 35. Somme = 11 × (5 + 35) / 2 = 220.
:::

:::terminal python
u0, r = 5, 3
termes = [u0 + n * r for n in range(11)]
print("u10 =", termes[-1])
print("Somme =", sum(termes))
--- attendu
u10 = 35
Somme = 220
:::

:::question Une suite arithmétique a u0 = 4 et r = 2. Que vaut u10 ?
- [ ] 20
- [x] 24
- [ ] 40
:::

:::question Complétez la formule du terme général
un = u0 + n × [[r]]
:::

# Suites géométriques
Niveau : Moyen

On multiplie toujours par le même nombre q, la **raison** : un+1 = un × q.

- terme général : un = u0 × q^n
- somme de u0 à un (q ≠ 1) : u0 × (1 - q^(n+1)) / (1 - q)

:::astuce
Une épargne placée à 4 % par an est une suite géométrique de raison 1,04 : chaque année, on multiplie par 1,04.
:::

:::terminal python
capital = 10000
for annee in range(1, 6):
    capital = capital * 1.04
    print(annee, round(capital, 2))
:::

:::exercice
Au bout de combien d'années le capital de 10 000 dépasse-t-il 15 000 ? Modifiez le programme avec une boucle while.
:::

:::solution
capital, annee = 10000, 0
while capital <= 15000:
    capital *= 1.04
    annee += 1
print(annee)   # 11 ans
:::

:::question Une suite géométrique a u0 = 3 et q = 2. Que vaut u3 ?
- [ ] 9
- [ ] 12
- [x] 24
--- explication
u3 = 3 × 2³ = 3 × 8 = 24.
:::

# Sens de variation
Niveau : Moyen

Pour savoir si une suite monte ou descend, on étudie le signe de un+1 - un :

- positif pour tout n : la suite est **croissante**
- négatif pour tout n : la suite est **décroissante**

Pour une suite géométrique à termes positifs, on compare plutôt q à 1 : q > 1 croissante, 0 < q < 1 décroissante.

:::exercice
Étudiez le sens de variation de un = n² - 4n.
:::

:::solution
un+1 - un = (n + 1)² - 4(n + 1) - n² + 4n = 2n - 3. C'est négatif pour n = 0 et n = 1, positif à partir de n = 2 : la suite décroît puis croît à partir du rang 2.
:::

:::question Une suite géométrique de premier terme positif et de raison 0,5 est...
- [ ] croissante
- [x] décroissante
- [ ] constante
:::

# Limites de suites
Niveau : Difficile

La limite décrit le comportement de un quand n devient très grand.

- suite géométrique : si -1 < q < 1, q^n tend vers 0 ; si q > 1, q^n tend vers +∞
- un = 1/n tend vers 0 ; un = n² tend vers +∞

:::terminal python
for n in [1, 10, 100, 1000, 10000]:
    print(n, (1 + 1 / n) ** n)
:::

:::astuce
Cette suite (1 + 1/n)^n s'approche de e ≈ 2,71828, le nombre à la base de l'exponentielle.
:::

:::exercice
Que vaut la limite de un = 3 × 0,5^n + 2 ? Vérifiez avec Python pour n = 50.
:::

:::solution
0,5^n tend vers 0, donc un tend vers 2. print(3 * 0.5 ** 50 + 2) affiche 2.0000000000000027 (à peu près 2).
:::

:::question Vers quoi tend 0,9^n quand n devient très grand ?
- [x] 0
- [ ] 1
- [ ] +∞
:::

:::question Complétez
Si q > 1 et u0 > 0, la suite géométrique tend vers [[+∞|+infini|l'infini|infini]].
:::
