TITRE : Les bases de la cybersécurité
RÉSUMÉ : Les principes, les mots de passe et le hachage, les failles web les plus courantes et comment s'en protéger.
DOMAINE : Cybersécurité
MODULE : Sécurité informatique
NIVEAU : FACILE

La cybersécurité protège les systèmes et les données contre les attaques. Ce cours présente les notions de base pour comprendre les attaques courantes et, surtout, s'en défendre.

:::attention
Ne testez jamais une attaque sur un système qui ne vous appartient pas ou sans autorisation écrite : c'est illégal. Entraînez-vous sur vos propres machines ou sur des plateformes faites pour ça.
:::

# Les trois piliers : confidentialité, intégrité, disponibilité
Niveau : Facile

- **Confidentialité** : seules les personnes autorisées lisent les données (chiffrement, contrôle d'accès)
- **Intégrité** : les données ne sont pas modifiées en cachette (hachage, signatures)
- **Disponibilité** : le service reste accessible (sauvegardes, protection contre le déni de service)

:::exercice
Une attaque qui inonde un site de requêtes jusqu'à le rendre inaccessible touche quel pilier ?
:::

:::solution
La disponibilité : c'est un déni de service (DoS, ou DDoS s'il vient de nombreuses machines).
:::

:::question Un rançongiciel chiffre les fichiers d'une entreprise. Quel pilier est touché en premier ?
- [ ] La confidentialité
- [ ] L'intégrité
- [x] La disponibilité
--- explication
Les fichiers ne sont plus utilisables : c'est la disponibilité. (S'ils sont aussi volés, la confidentialité est touchée.)
:::

# Mots de passe et hachage
Niveau : Facile

Un site sérieux ne garde jamais votre mot de passe en clair : il garde son **empreinte** (hash), calculée par une fonction à sens unique. À la connexion, il recalcule l'empreinte et compare.

:::terminal python
import hashlib
for mot in ["azerty", "azertz"]:
    print(mot, hashlib.sha256(mot.encode()).hexdigest()[:16], "...")
:::

Une lettre change, et l'empreinte n'a plus rien à voir : c'est l'effet avalanche.

:::attention
SHA-256 seul est trop rapide pour des mots de passe : un attaquant en teste des milliards par seconde. On utilise des fonctions lentes faites pour ça : bcrypt, scrypt ou Argon2, avec un sel différent pour chaque compte.
:::

:::astuce
Un bon mot de passe est long : une phrase de 4 ou 5 mots vaut mieux que « P@ssw0rd ». Et un mot de passe différent par site, gardé dans un gestionnaire.
:::

:::question Comment un site sérieux garde-t-il votre mot de passe ?
- [ ] En clair, dans la base
- [ ] Chiffré avec une clé que le site garde
- [x] Haché avec une fonction lente (bcrypt, Argon2) et un sel
:::

:::question Lequel de ces mots de passe est le plus solide ?
- [ ] P@ssw0rd!
- [ ] 12345678
- [x] cheval-bleu-pluie-safi-2026
--- explication
La longueur compte plus que les symboles : une phrase de plusieurs mots est longue et facile à retenir.
:::

# L'injection SQL
Niveau : Moyen

Si une application colle ce que tape l'utilisateur directement dans une requête SQL, il peut changer le sens de la requête.

:::terminal sql
-- Ce qu'a tapé l'attaquant dans le champ « nom » : ' OR '1'='1
SELECT * FROM compte WHERE nom = '' OR '1'='1';
--- base
CREATE TABLE compte (id INTEGER PRIMARY KEY, nom TEXT, role TEXT);
INSERT INTO compte (nom, role) VALUES ('yasmine', 'eleve'), ('omar', 'eleve'), ('admin', 'admin');
:::

La condition '1'='1' est toujours vraie : la requête renvoie **tous** les comptes.

:::solution La parade
Les requêtes préparées : le texte de l'utilisateur est envoyé à part, comme une simple valeur, jamais comme du SQL. Par exemple en Node.js : requete('SELECT * FROM compte WHERE nom = $1', [nom]).
:::

:::question Quelle est la bonne parade contre l'injection SQL ?
- [ ] Interdire les apostrophes dans les formulaires
- [x] Les requêtes préparées (paramètres)
- [ ] Cacher les messages d'erreur
:::

:::question Complétez la requête préparée (PostgreSQL)
SELECT * FROM compte WHERE nom = [[$1]]
:::

# Le cross-site scripting (XSS)
Niveau : Moyen

Si un site affiche tel quel un texte écrit par un utilisateur, ce texte peut contenir du code qui s'exécutera chez les autres visiteurs (voler une session, modifier la page).

```
Commentaire posté : <script>envoyer(document.cookie)</script>
```

Parades :

- échapper tout ce qui vient des utilisateurs avant de l'afficher (< devient &lt;) : React le fait automatiquement
- une politique de sécurité du contenu (Content-Security-Policy) qui interdit les scripts inconnus
- des cookies de session HttpOnly, illisibles par JavaScript

:::exercice
Dans le terminal HTML ci-dessous, le script ne s'exécute pas. Pourquoi, d'après vous ?
:::

:::terminal html
<p>Commentaire : bonjour !</p>
<script>document.body.innerHTML = '<h1>Piraté</h1>'</script>
:::

:::solution
L'aperçu est un cadre isolé (sandbox) qui interdit tous les scripts : c'est une défense contre le XSS.
:::

:::question Qu'est-ce qui protège un cookie de session contre un vol par un script XSS ?
- [ ] L'attribut Secure
- [x] L'attribut HttpOnly
- [ ] Un nom de cookie compliqué
--- explication
HttpOnly empêche JavaScript de lire le cookie ; Secure l'envoie seulement en HTTPS (utile aussi, mais pas contre le XSS).
:::

# Se défendre : les bons réflexes
Niveau : Difficile

- mettre à jour systèmes et logiciels : la plupart des attaques visent des failles connues et corrigées
- moindre privilège : chaque compte et chaque service n'a que les droits dont il a besoin
- double authentification sur les comptes importants
- sauvegardes régulières, testées, dont une copie hors ligne (contre les rançongiciels)
- se méfier des liens et pièces jointes inattendus : l'hameçonnage (phishing) reste l'attaque n°1
- journaliser et surveiller pour détecter vite

:::exercice
Vous recevez un e-mail « Votre compte bancaire sera bloqué, cliquez ici pour le vérifier ». Citez trois indices d'hameçonnage et ce qu'il faut faire.
:::

:::solution
Indices : l'urgence et la menace, l'adresse de l'expéditeur ou du lien qui ne correspond pas à la banque, la demande d'identifiants. Il ne faut pas cliquer : aller sur le site officiel en tapant l'adresse soi-même, ou appeler la banque, puis signaler le message.
:::

:::question Quelle est l'attaque la plus courante contre les utilisateurs ?
- [x] L'hameçonnage (phishing)
- [ ] Le piratage du Wi-Fi
- [ ] Le vol d'ordinateur
:::

:::question Complétez
Donner à chaque compte seulement les droits dont il a besoin, c'est le principe du moindre [[privilège|privilege]].
:::
