// Un exemple de cours en chapitres, à télécharger depuis le guide puis à importer dans « Mes cours »
export const EXEMPLE_COURS = `# Les bases de HTML

Dans ce cours, vous allez écrire votre première page web, chapitre après chapitre.

# Découverte : la structure d'une page

Une page HTML est faite de **balises** : un mot entre < et >.

\`\`\`
<!doctype html>
<html>
  <head><title>Ma page</title></head>
  <body>Bonjour !</body>
</html>
\`\`\`

:::exercice
Écrivez une page dont le titre est « Mon CV ».
:::

:::solution
<title>Mon CV</title> dans la partie head.
:::

Essayez vous-même :

:::terminal html
<!doctype html>
<title>Mon CV</title>
<h1>Mon CV</h1>
<p>Étudiant en informatique.</p>
:::

:::question Dans quelle partie de la page met-on le contenu visible ?
- [ ] head
- [x] body
--- explication
head contient les informations sur la page ; ce qui s'affiche va dans body.
:::

# Les titres et les paragraphes

- h1 à h6 : les titres, du plus grand au plus petit
- p : un paragraphe

:::astuce
Un seul h1 par page : c'est le titre principal.
:::

# Avancé : les formulaires

Un formulaire envoie des données : form, input, label, button.

:::attention
Chaque champ a son label : c'est indispensable pour l'accessibilité.
:::
`

export function telechargerExempleCours() {
  const lien = document.createElement('a')
  lien.href = URL.createObjectURL(new Blob([EXEMPLE_COURS], { type: 'text/markdown;charset=utf-8' }))
  lien.download = 'exemple-cours-en-chapitres.md'
  lien.click()
  setTimeout(() => URL.revokeObjectURL(lien.href), 1000)
}

// Les cours complets prêts à importer (public/exemples/cours)
export const COURS_PRETS = [
  { fichier: 'html-css.md', titre: 'HTML et CSS, de la première page à la mise en page', domaine: 'Développement web' },
  { fichier: 'javascript.md', titre: 'JavaScript pas à pas', domaine: 'Programmation' },
  { fichier: 'python.md', titre: 'Python pour débuter', domaine: 'Programmation' },
  { fichier: 'sql.md', titre: 'SQL : interroger une base de données', domaine: 'Bases de données' },
  { fichier: 'reseaux.md', titre: 'Les réseaux : du modèle OSI à TCP/IP', domaine: 'Réseau' },
  { fichier: 'cybersecurite.md', titre: 'Les bases de la cybersécurité', domaine: 'Cybersécurité' },
  { fichier: 'maths-suites.md', titre: 'Les suites numériques', domaine: 'Mathématiques' },
]
