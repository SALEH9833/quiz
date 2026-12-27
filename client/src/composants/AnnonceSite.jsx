import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Icone } from './Icone.jsx'
import { useAnnoncesSite } from '../hooks/useAnnoncesSite.js'
import { t } from '../outils/langue.js'

// Le bouton d'une annonce : une page du site (lien interne) ou un autre site (nouvel onglet)
function BoutonAnnonce({ annonce, className }) {
  if (!annonce.lien) return null
  const contenu = <>{annonce.bouton || t('En savoir plus')} <Icone nom="fleche" taille={16} /></>
  return annonce.lien.startsWith('/')
    ? <Link to={annonce.lien} className={className}>{contenu}</Link>
    : <a href={annonce.lien} target="_blank" rel="noopener noreferrer" className={className}>{contenu}</a>
}

// Une annonce en carte (image facultative, titre, texte, bouton)
export function CarteAnnonce({ annonce, compacte = false }) {
  return (
    <article className={`carte-annonce carte-dyn${compacte ? ' compacte' : ''}${annonce.image ? ' avec-image' : ''}`}>
      {annonce.image && <img src={annonce.image} alt="" loading="lazy" />}
      <div className="carte-annonce-texte">
        <span className="carte-annonce-etiquette"><Icone nom="annonce" taille={14} />{' '}{t('À la une')}</span>
        <h3 dir="auto">{annonce.titre}</h3>
        {annonce.texte && <p dir="auto">{annonce.texte}</p>}
        <BoutonAnnonce annonce={annonce} className="bouton bouton-pilule bouton-citron bouton-petit bouton-fleche" />
      </div>
    </article>
  )
}

// Accueil : la bande « À la une » (rien s'il n'y a pas d'annonce). Plusieurs : elles défilent toutes seules.
export function ALaUne() {
  const annonces = useAnnoncesSite()
  const [i, setI] = useState(0)
  const n = annonces.length
  useEffect(() => {
    if (n < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const tx = setInterval(() => setI((x) => (x + 1) % n), 7000)
    return () => clearInterval(tx)
  }, [n])
  if (n === 0) return null
  const actuelle = annonces[i % n]
  return (
    <section id="a-la-une" className="a-la-une" aria-label={t('À la une')} aria-roledescription="carrousel">
      <div key={actuelle.id} className="a-la-une-diapo">
        <CarteAnnonce annonce={actuelle} />
      </div>
      {n > 1 && (
        <div className="a-la-une-points" role="tablist" aria-label={t('Choisir une annonce')}>
          {annonces.map((a, j) => (
            <button key={a.id} type="button" role="tab" aria-selected={j === i % n} aria-label={a.titre}
              className={j === i % n ? 'actif' : ''} onClick={() => setI(j)} />
          ))}
        </div>
      )}
    </section>
  )
}
