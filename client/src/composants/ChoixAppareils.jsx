import { Icone } from './Icone.jsx'
import { listeAppareils, ORDRE_APPAREILS } from '../outils/appareil.js'
import { t } from '../outils/langue.js'

const APPAREILS = [
  { valeur: 'ORDINATEUR', libelle: t('Ordinateur') },
  { valeur: 'TABLETTE', libelle: t('Tablette') },
  { valeur: 'TELEPHONE', libelle: t('Téléphone') },
]

// Les appareils d'une session : tous, ou un ou deux types au choix.
// Depuis « Tous », un clic sur un appareil choisit CET appareil (il ne le retire pas).
// Ensuite, chaque clic ajoute ou retire un appareil ; il en reste toujours au moins un.
export function ChoixAppareils({ appareils, changer, desactive = false, titre = t('Sur quels appareils se passe le test ?') }) {
  const tous = appareils.length === ORDRE_APPAREILS.length
  function basculer(a) {
    if (tous) { changer([a]); return }
    const suivant = appareils.includes(a) ? appareils.filter((x) => x !== a) : [...appareils, a]
    if (suivant.length > 0) changer(ORDRE_APPAREILS.filter((x) => suivant.includes(x)))
  }
  return (
    <fieldset className="choix-appareils" disabled={desactive}>
      <legend>{titre}</legend>
      <button type="button" className={`choix-appareil${tous ? ' actif' : ''}`} aria-pressed={tous} onClick={() => { if (!tous) changer(ORDRE_APPAREILS) }}>
        <Icone nom="participants" taille={26} />
        <span>{t('Tous')}</span>
      </button>
      {APPAREILS.map((c) => {
        const coche = !tous && appareils.includes(c.valeur)
        return (
          <label key={c.valeur} className={`choix-appareil${coche ? ' actif' : ''}`}>
            <input type="checkbox" checked={coche} onChange={() => basculer(c.valeur)} />
            <Icone nom={c.valeur} taille={26} />
            <span>{c.libelle}</span>
            {coche && <span className="coche-appareil" aria-hidden="true"><Icone nom="juste" taille={13} /></span>}
          </label>
        )
      })}
      <p className="aide resume-appareils">
        {tous
          ? t('Tous les appareils sont acceptés. Pour limiter, cliquez sur un ou deux appareils.')
          : <>{t('Le test se passe sur')}{' '}<strong>{listeAppareils(appareils)}</strong>{' '}{t('seulement. Cliquez encore pour ajouter ou retirer.')}</>}
      </p>
    </fieldset>
  )
}
