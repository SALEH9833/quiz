// Le texte d'un cours, avec une mise en forme simple que le professeur tape lui-même :
//   # Titre, ## Sous-titre, ### Petit titre
//   - élément de liste (ou * élément), 1. liste numérotée
//   > citation ou remarque
//   ``` puis le code sur plusieurs lignes, puis ```
//   **gras**, `code`, et les adresses https://… deviennent des liens
//   :::exercice (titre facultatif) … ::: une boîte ; aussi :::solution (cachée, à déplier), :::astuce, :::attention
//   :::terminal python (ou js, sql, html) … ::: un terminal pour essayer du code (voir Terminal.jsx)
//   :::question … ::: un petit test corrigé tout de suite : choix - [x] / - [ ] ou trous [[réponse]] (voir questionCours.js)
// Tout est rendu en éléments React : jamais de HTML tapé par quelqu'un n'arrive dans la page.
import { lireBlocs } from '../outils/texteCours.js'
import { Icone } from './Icone.jsx'
import { Terminal } from './Terminal.jsx'
import { QuestionCours } from './QuestionCours.jsx'
import { t } from '../outils/langue.js'

const EN_LIGNE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|https?:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?])/g

// Une adresse web sûre : seulement http ou https (jamais javascript:, data:…), relue par URL
function lienWeb(texte) {
  if (!/^https?:\/\//.test(texte)) return null
  try {
    const url = new URL(texte)
    return url.protocol === 'https:' || url.protocol === 'http:' ? encodeURI(decodeURI(url.href)) : null
  } catch {
    return null
  }
}

function enLigne(texte, cle) {
  return texte.split(EN_LIGNE).map((morceau, i) => {
    const k = `${cle}-${i}`
    if (!morceau) return null
    if (morceau.startsWith('**') && morceau.endsWith('**') && morceau.length > 4) return <strong key={k}>{morceau.slice(2, -2)}</strong>
    if (morceau.startsWith('`') && morceau.endsWith('`') && morceau.length > 2) return <code key={k}>{morceau.slice(1, -1)}</code>
    const lien = lienWeb(morceau)
    if (lien) return <a key={k} href={lien} target="_blank" rel="noopener noreferrer nofollow">{morceau}</a>
    return morceau
  })
}

// Les boîtes : leur nom affiché et leur icône
const BOITES = {
  exercice: { libelle: t('Exercice'), icone: 'modifier' },
  solution: { libelle: t('Voir la solution'), icone: 'verifie' },
  astuce: { libelle: t('Astuce'), icone: 'eclair' },
  attention: { libelle: t('Attention'), icone: 'alerte' },
}

export function ContenuCours({ texte }) {
  return (
    <div className="contenu-cours" dir="auto">
      <Blocs texte={texte} ancres />
    </div>
  )
}

function Boite({ b }) {
  if (b.genre === 'terminal') return <Terminal langage={b.titre || 'js'} texte={b.texte} />
  if (b.genre === 'question' || b.genre === 'test') return <QuestionCours titre={b.titre} texte={b.texte} enLigne={enLigne} />
  const genre = BOITES[b.genre] ? b.genre : 'astuce'
  const { libelle, icone } = BOITES[genre]
  const titre = b.titre ? `${libelle} : ${b.titre}` : libelle
  if (genre === 'solution') {
    return (
      <details className="boite boite-solution">
        <summary><Icone nom={icone} taille={16} /> {enLigne(titre, 's')}</summary>
        <div className="boite-texte"><Blocs texte={b.texte} /></div>
      </details>
    )
  }
  return (
    <aside className={`boite boite-${genre}`}>
      <p className="boite-titre"><Icone nom={icone} taille={16} /> {enLigne(titre, 't')}</p>
      <div className="boite-texte"><Blocs texte={b.texte} /></div>
    </aside>
  )
}

function Blocs({ texte, ancres = false }) {
  let n = 0
  return (
    <>
      {lireBlocs(texte).map((b, i) => {
        const k = `b${i}`
        switch (b.type) {
          case 'titre': {
            const Balise = `h${b.niveau + 1}`
            const id = ancres && b.niveau <= 2 ? `partie-${++n}` : undefined   // pas d'ancre dans une boîte
            return <Balise key={k} id={id}>{enLigne(b.texte, k)}</Balise>
          }
          case 'ul': return <ul key={k}>{b.elements.map((e, j) => <li key={j}>{enLigne(e, `${k}-${j}`)}</li>)}</ul>
          case 'ol': return <ol key={k}>{b.elements.map((e, j) => <li key={j}>{enLigne(e, `${k}-${j}`)}</li>)}</ol>
          case 'citation': return <blockquote key={k}>{enLigne(b.texte, k)}</blockquote>
          case 'code': return <pre key={k} dir="ltr"><code>{b.texte}</code></pre>
          case 'boite': return <Boite key={k} b={b} />
          default: return <p key={k}>{enLigne(b.texte, k)}</p>
        }
      })}
    </>
  )
}
