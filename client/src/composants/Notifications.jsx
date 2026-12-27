import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { Icone } from './Icone.jsx'
import { BoutonInstaller } from './Application.jsx'
import { t } from '../outils/langue.js'
import { abonnementActuel, activerNotifications, desactiverNotifications, estInstallee, estIOS, notificationsPossibles } from '../outils/pwa.js'

const TYPES = [
  { valeur: 'MESSAGE', libelle: t('Nouveaux messages') },
  { valeur: 'CLASSE', libelle: t('Avis et devoirs de ma classe') },
  { valeur: 'EXAMEN', libelle: t('Inscription à un examen') },
  { valeur: 'ABONNEMENT', libelle: t('Nouveaux quiz et cours des professeurs suivis') },
  { valeur: 'COMPTE', libelle: t('Réponse à ma demande de compte professeur') },
]

// « Mon compte » : recevoir des notifications sur cet appareil (BF-C35), et choisir lesquelles
export function CarteNotifications() {
  const reglages = useApi('/notifications/reglages')
  const [ici, setIci] = useState(null)              // cet appareil est-il abonné ?
  const [choix, setChoix] = useState(null)        // les types choisis ici, avant le prochain rechargement
  const [etat, setEtat] = useState(null)            // message d'erreur ou de réussite
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => { abonnementActuel().then((a) => setIci(Boolean(a))).catch(() => setIci(false)) }, [])

  if (!reglages.donnees?.active) return null
  const types = choix ?? reglages.donnees.types
  const iphoneNonInstalle = estIOS() && !estInstallee()

  async function basculer() {
    setEnvoi(true); setEtat(null)
    try {
      if (ici) { await desactiverNotifications(); setIci(false) } else { await activerNotifications(); setIci(true); setEtat(t('Notifications activées sur cet appareil.')) }
      reglages.recharger()
    } catch (err) {
      setEtat(err.message === 'refus'
        ? t('Le navigateur a bloqué les notifications : autorisez-les dans les réglages du site, puis réessayez.')
        : t('Impossible d’activer les notifications sur cet appareil.'))
    } finally { setEnvoi(false) }
  }

  async function choisir(valeur) {
    const suivants = types.includes(valeur) ? types.filter((x) => x !== valeur) : [...types, valeur]
    setChoix(suivants)
    await api.put('/notifications/reglages', { types: suivants }).catch(() => setChoix(types))
  }

  return (
    <section className="carte notifications" aria-labelledby="titre-notifications">
      <h2 id="titre-notifications" className="titre-carte"><Icone nom="annonce" taille={18} />{' '}{t('Notifications')}</h2>
      <p className="aide">{t('Recevez une notification sur ce téléphone ou cet ordinateur, même quand le site est fermé.')}</p>
      {!notificationsPossibles() || iphoneNonInstalle ? (
        <>
          <p className="aide">{iphoneNonInstalle
            ? t('Sur iPhone et iPad, les notifications marchent quand le site est installé sur l’écran d’accueil (iOS 16.4 ou plus récent).')
            : t('Ce navigateur ne permet pas les notifications.')}</p>
          <BoutonInstaller />
        </>
      ) : (
        <button type="button" className={`bouton bouton-pilule${ici ? ' bouton-secondaire' : ' bouton-citron'}`} disabled={envoi || ici === null} onClick={basculer}>
          <Icone nom={ici ? 'faux' : 'annonce'} taille={16} />{' '}{ici ? t('Désactiver sur cet appareil') : t('Activer sur cet appareil')}
        </button>
      )}
      {etat && <p className="aide" role="status">{etat}</p>}
      {types && (
        <fieldset className="types-notifications">
          <legend>{t('Me prévenir pour')}</legend>
          {TYPES.map((x) => (
            <label key={x.valeur} className="case">
              <input type="checkbox" checked={types.includes(x.valeur)} onChange={() => choisir(x.valeur)} />
              <span>{x.libelle}</span>
            </label>
          ))}
        </fieldset>
      )}
    </section>
  )
}
