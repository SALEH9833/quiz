import { useEffect, useRef, useState } from 'react'
import { RESEAU } from '../api.js'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

// Connexion perdue (téléphone qui passe sous un tunnel, Wi-Fi de la salle qui coupe) : un bandeau rassure l'élève.
// Les pages continuent d'interroger le serveur toutes seules ; dès qu'il répond, « Connexion rétablie » un instant.
export function BandeauReseau() {
  const [etat, setEtat] = useState('ok')   // 'ok', 'perdu' ou 'retabli'
  const perdu = useRef(false)
  useEffect(() => {
    let minuteur
    const changer = (enLigne) => {
      if (!enLigne) { perdu.current = true; clearTimeout(minuteur); setEtat('perdu'); return }
      if (!perdu.current) return
      perdu.current = false
      setEtat('retabli')
      clearTimeout(minuteur)
      minuteur = setTimeout(() => setEtat('ok'), 3000)
    }
    const surReseau = (e) => changer(e.detail.enLigne)
    const horsLigne = () => changer(false)
    window.addEventListener(RESEAU, surReseau)
    window.addEventListener('offline', horsLigne)
    return () => { clearTimeout(minuteur); window.removeEventListener(RESEAU, surReseau); window.removeEventListener('offline', horsLigne) }
  }, [])
  if (etat === 'ok') return null
  return (
    <div className={`bandeau-reseau ${etat}`} role="status" aria-live="polite">
      {etat === 'perdu'
        ? <><span className="roue-petite" aria-hidden="true" />{' '}{t('Connexion perdue. Reconnexion en cours… Vos réponses déjà envoyées sont gardées.')}</>
        : <><Icone nom="juste" taille={18} />{' '}{t('Connexion rétablie')}</>}
    </div>
  )
}
