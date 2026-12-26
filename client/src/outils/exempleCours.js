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
