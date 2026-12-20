import { useEffect, useState } from 'react'
import { CarteAnnonce } from '../composants/AnnonceSite.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { EnTetePage } from '../composants/EnTetePage.jsx'
import { EtatVide } from '../composants/EtatVide.jsx'
import { useTitre } from '../hooks/useTitre.js'
import { lireAnnoncesSite } from '../outils/annonces.js'

// Toutes les annonces du site (écrites dans l'administration), les unes sous les autres
export function Annonces() {
  useTitre('Annonces')
  const [annonces, setAnnonces] = useState(null)   // null tant qu'elles arrivent
  useEffect(() => {
    let actif = true
    lireAnnoncesSite().then((a) => { if (actif) setAnnonces(Array.isArray(a) ? a : []) })
    return () => { actif = false }
  }, [])
  return (
    <section className="page-annonces">
      <EnTetePage titre="Annonces" resume="Les nouveautés du site, les événements et les informations importantes." />
      {annonces === null ? <Chargement />
        : annonces.length === 0
          ? <EtatVide icone="annonce" titre="Aucune annonce pour le moment" texte="Revenez bientôt : les nouveautés apparaîtront ici." />
          : <div className="liste-annonces">{annonces.map((a) => <CarteAnnonce key={a.id} annonce={a} />)}</div>}
    </section>
  )
}
