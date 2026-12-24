import { Fragment, useEffect, useMemo, useState } from 'react'
import { decouperFormules } from '../outils/formules.js'

// Un texte qui peut contenir des formules LaTeX ($x^2$, $$…$$) : découpé par outils/formules.js.
// KaTeX n'est chargé que si un texte contient vraiment une formule (le reste du site ne le télécharge pas).
let katexCharge = null
let promesse = null
function chargerKatex() {
  promesse ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([m]) => {
    katexCharge = m.default
    return katexCharge
  })
  return promesse
}

export function TexteMath({ texte, as: Balise = 'span', ...props }) {
  const morceaux = useMemo(() => decouperFormules(texte), [texte])
  const avecFormules = morceaux.some((m) => m.formule)
  const [katex, setKatex] = useState(() => katexCharge)

  useEffect(() => {
    if (!avecFormules || katex) return undefined
    let vivant = true
    chargerKatex().then((k) => { if (vivant) setKatex(() => k) }).catch(() => {})
    return () => { vivant = false }
  }, [avecFormules, katex])

  if (!avecFormules) return <Balise {...props}>{texte}</Balise>
  return (
    <Balise {...props}>
      {morceaux.map((m, i) => {
        if (!m.formule) return <Fragment key={i}>{m.texte}</Fragment>
        // En attendant KaTeX (une fraction de seconde), la formule s'affiche telle qu'elle est écrite
        if (!katex) return <code key={i} className="formule-attente">{m.formule}</code>
        // KaTeX échappe lui-même le texte et refuse les commandes dangereuses (trust désactivé par défaut)
        const html = katex.renderToString(m.formule, { throwOnError: false, displayMode: m.bloc, output: 'html' })
        return <span key={i} className={m.bloc ? 'formule formule-bloc' : 'formule'} dir="ltr" dangerouslySetInnerHTML={{ __html: html }} />
      })}
    </Balise>
  )
}

// L'image d'une réponse (QCM, sondage), en vignette au-dessus de son texte
export function ImageReponse({ src }) {
  if (!src) return null
  return <img className="image-reponse" src={src} alt="" loading="lazy" />
}
