import { useState } from 'react'
import { parametres } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { LOCALE } from '../../outils/langue.js'

const TYPES = {
  CONNEXION_ECHOUEE: { libelle: 'Connexions échouées', court: 'Connexion échouée', icone: 'cle', aide: 'Mauvais mot de passe ou compte inconnu' },
  LIMITE: { libelle: 'Limites atteintes', court: 'Limite atteinte', icone: 'chrono', aide: 'Trop d’essais : la limite a bloqué' },
  ACCES_REFUSE: { libelle: 'Accès refusés', court: 'Accès refusé', icone: 'cadenas', aide: 'Espace professeur ou admin, sans le droit' },
  SONDE: { libelle: 'Sondes de robots', court: 'Sonde', icone: 'alerte', aide: 'Adresses comme /.env ou /wp-login.php' },
}
const FILTRES = [{ valeur: '', libelle: 'Tout' }, ...Object.entries(TYPES).map(([valeur, t]) => ({ valeur, libelle: t.libelle }))]
const quand = (d) => new Date(d).toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })

// Le journal de sécurité : ce qui ressemble à une attaque, sur les 30 derniers jours
export function Securite() {
  const [type, setType] = useState('')
  const rapport = useApi(`/admin/securite${parametres({ type })}`)
  const r = rapport.donnees

  return (
    <>
      <EnTetePage titre="Sécurité" resume="Connexions échouées, limites d’essais atteintes, accès refusés et sondes de robots, gardés 30 jours. L’adresse e-mail tentée est masquée ; les mots de passe ne sont jamais notés.">
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={rapport.recharger}><Icone nom="rejouer" taille={16} /> Actualiser</button>
      </EnTetePage>
      <MessageErreur erreur={rapport.erreur} reessayer={rapport.recharger} />
      {!r && rapport.chargement && <Chargement />}
      {r && (
        <>
          <ul className="securite-chiffres" aria-label="Les dernières 24 heures">
            {Object.entries(TYPES).map(([cle, t]) => (
              <li key={cle} className={r.dernieres24h[cle] > 0 ? 'actif' : ''}>
                <span className="securite-icone"><Icone nom={t.icone} taille={20} /></span>
                <strong>{r.dernieres24h[cle]}</strong>
                <span>{t.libelle}</span>
                <small>{t.aide} · 24 h</small>
              </li>
            ))}
          </ul>

          {r.adresses.length > 0 && (
            <section className="carte securite-adresses">
              <h2 className="titre-carte">Adresses les plus actives (7 jours)</h2>
              <ol>
                {r.adresses.map((a) => (
                  <li key={a.ip}>
                    <code>{a.ip}</code>
                    <span className="securite-types">{a.types.map((t) => <span key={t} className={`puce-securite puce-${t.toLowerCase()}`}>{TYPES[t]?.court ?? t}</span>)}</span>
                    <strong>{a.nombre}</strong>
                    <small>dernier : {quand(a.dernier)}</small>
                  </li>
                ))}
              </ol>
              <p className="aide">Une adresse peut être partagée (école, café, VPN). Pour en bloquer une : Cloudflare, Security, WAF, règle personnalisée.</p>
            </section>
          )}

          <div className="barre-outils">
            <Segments libelle="Filtrer par type" valeur={type} options={FILTRES} changer={setType} />
          </div>
          {r.evenements.length === 0 ? (
            <EtatVide icone="verifie" titre="Rien à signaler" texte="Aucun événement de ce type sur les 30 derniers jours." />
          ) : (
            <div className="tableau-defilant">
              <table className="tableau securite-tableau">
                <thead><tr><th>Quand</th><th>Type</th><th>Adresse IP</th><th>Requête</th><th>Détail</th></tr></thead>
                <tbody>
                  {r.evenements.map((e) => (
                    <tr key={e.id}>
                      <td>{quand(e.survenuLe)}</td>
                      <td><span className={`puce-securite puce-${e.type.toLowerCase()}`}>{TYPES[e.type]?.court ?? e.type}</span></td>
                      <td><code>{e.ip ?? '?'}</code></td>
                      <td><code>{e.methode} {e.chemin}</code></td>
                      <td className="securite-detail">{e.detail ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  )
}
