import { useEffect, useState } from 'react'
import { CarteAnnonce } from '../composants/AnnonceSite.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { EnTetePage } from '../composants/EnTetePage.jsx'
import { EtatVide } from '../composants/EtatVide.jsx'
import { useTitre } from '../hooks/useTitre.js'
import { lireAnnoncesSite } from '../outils/annonces.js'
import { useApi } from '../hooks/useApi.js'
import { InteractionsAnnonce } from '../composants/InteractionsAnnonce.jsx'
import { t } from '../outils/langue.js'

// Toutes les annonces du site (écrites dans l'administration), les unes sous les autres
export function Annonces() {
  useTitre(t('Annonces'))
  const [annonces, setAnnonces] = useState(null)   // null tant qu'elles arrivent
  const { donnees: compteurs } = useApi('/annonces/interactions')
  useEffect(() => {
    let actif = true
    lireAnnoncesSite().then((a) => { if (actif) setAnnonces(Array.isArray(a) ? a : []) })
    return () => { actif = false }
  }, [])
  return (
    <section className="page-annonces">
      <EnTetePage titre={t('Annonces')} resume={t('Les nouveautés du site, les événements et les informations importantes. Réagissez et commentez, avec ou sans compte, quand l’annonce le permet.')} />
      {annonces === null ? <Chargement />
        : annonces.length === 0
          ? <EtatVide icone="annonce" titre={t('Aucune annonce pour le moment')} texte={t('Revenez bientôt : les nouveautés apparaîtront ici.')} />
          : (
            <div className="liste-annonces">
              {annonces.map((a) => (
                <div key={a.id} className="annonce-avec-reactions">
                  <CarteAnnonce annonce={a} />
                  {a.reactions !== false && <InteractionsAnnonce annonceId={a.id} compteurs={compteurs?.find((c) => c.id === a.id)} />}
                </div>
              ))}
            </div>
          )}
    </section>
  )
}
