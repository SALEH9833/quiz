// Le texte d'un cours, avec une mise en forme simple que le professeur tape lui-même :
//   # Titre, ## Sous-titre, ### Petit titre
//   - élément de liste (ou * élément), 1. liste numérotée
//   > citation ou remarque
//   ``` puis le code sur plusieurs lignes, puis ```
//   **gras**, `code`, et les adresses https://… deviennent des liens
// Tout est rendu en éléments React : jamais de HTML tapé par quelqu'un n'arrive dans la page.
import { lireBlocs } from '../outils/texteCours.js'

const EN_LIGNE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|https?:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?])/g

function enLigne(texte, cle) {
  return texte.split(EN_LIGNE).map((morceau, i) => {
    const k = `${cle}-${i}`
    if (!morceau) return null
    if (morceau.startsWith('**') && morceau.endsWith('**') && morceau.length > 4) return <strong key={k}>{morceau.slice(2, -2)}</strong>
    if (morceau.startsWith('`') && morceau.endsWith('`') && morceau.length > 2) return <code key={k}>{morceau.slice(1, -1)}</code>
    if (/^https?:\/\//.test(morceau)) return <a key={k} href={morceau} target="_blank" rel="noopener noreferrer nofollow">{morceau}</a>
    return morceau
  })
}

export function ContenuCours({ texte }) {
  let n = 0
  return (
    <div className="contenu-cours" dir="auto">
      {lireBlocs(texte).map((b, i) => {
        const k = `b${i}`
        switch (b.type) {
          case 'titre': {
            const Balise = `h${b.niveau + 1}`
            const id = b.niveau <= 2 ? `partie-${++n}` : undefined
            return <Balise key={k} id={id}>{enLigne(b.texte, k)}</Balise>
          }
          case 'ul': return <ul key={k}>{b.elements.map((e, j) => <li key={j}>{enLigne(e, `${k}-${j}`)}</li>)}</ul>
          case 'ol': return <ol key={k}>{b.elements.map((e, j) => <li key={j}>{enLigne(e, `${k}-${j}`)}</li>)}</ol>
          case 'citation': return <blockquote key={k}>{enLigne(b.texte, k)}</blockquote>
          case 'code': return <pre key={k} dir="ltr"><code>{b.texte}</code></pre>
          default: return <p key={k}>{enLigne(b.texte, k)}</p>
        }
      })}
    </div>
  )
}
