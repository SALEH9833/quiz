import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Champ } from '../../composants/Champ.jsx'
import { ZoneTexte } from '../../composants/ZoneTexte.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { pluriel } from '../../outils/format.js'
import { t } from '../../outils/langue.js'

const CHAMPS = ['bio', 'matiere', 'etablissement', 'contactCourriel', 'contactWhatsapp', 'contactLien']

// Le professeur règle sa page publique : ce qu'il dit de lui, et le contact qu'il accepte de montrer
export function ProfilPublic() {
  const profil = useApi('/createur/profil')
  if (profil.chargement && !profil.donnees) return <Chargement />
  if (profil.erreur) return <MessageErreur erreur={profil.erreur} reessayer={profil.recharger} />
  if (!profil.donnees) return null
  return <Formulaire initial={profil.donnees} />
}

function Formulaire({ initial }) {
  const action = useEnvoi()
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(CHAMPS.map((c) => [c, initial[c] ?? ''])),
    profilPublic: initial.profilPublic,
  }))
  const [enregistre, setEnregistre] = useState(false)
  const changer = (champ) => (e) => { setEnregistre(false); setForm((f) => ({ ...f, [champ]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })) }
  function enregistrer(e) {
    e.preventDefault()
    action.envoyer(() => api.put('/createur/profil', form)).then((p) => {
      setForm({ ...Object.fromEntries(CHAMPS.map((c) => [c, p[c] ?? ''])), profilPublic: p.profilPublic })
      setEnregistre(true)
    }).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre={t('Mon profil public')} resume={t('Ce que voient les élèves sur votre page. {v1} pour l’instant.', { v1: pluriel(initial.abonnes, 'abonné') })}>
        <Link to={`/prof/${initial.pseudo}`} className="bouton bouton-pilule bouton-secondaire"><Icone nom="surveille" taille={16} />{' '}{t('Voir ma page')}</Link>
      </EnTetePage>
      <form className="feuille formulaire-profil" onSubmit={enregistrer}>
        <ZoneTexte label={t('Présentation')} maxLength={500} value={form.bio} onChange={changer('bio')}
          placeholder={t('Ce que vous enseignez, depuis quand, à qui…')} aide={`${form.bio.length} / 500`} />
        <div className="grille-deux-champs">
          <Champ label={t('Matière')} maxLength={100} value={form.matiere} onChange={changer('matiere')} placeholder={t('Ex. Réseaux, Mathématiques')} />
          <Champ label={t('Établissement')} maxLength={150} value={form.etablissement} onChange={changer('etablissement')} placeholder={t('Ex. EST Safi')} />
        </div>
        <fieldset className="groupe-champs">
          <legend>{t('Contact (facultatif, seulement ce que vous voulez montrer)')}</legend>
          <Champ label={t('E-mail de contact')} type="email" maxLength={255} value={form.contactCourriel} onChange={changer('contactCourriel')}
            aide={t('Il sera visible par tous : une adresse de travail plutôt que personnelle.')} />
          <Champ label={t('WhatsApp')} type="tel" maxLength={20} value={form.contactWhatsapp} onChange={changer('contactWhatsapp')} placeholder="+212600000000" />
          <Champ label={t('Lien (site, chaîne, LinkedIn)')} type="url" maxLength={500} value={form.contactLien} onChange={changer('contactLien')} placeholder={t('https://…')} />
        </fieldset>
        <label className="interrupteur">
          <input type="checkbox" role="switch" checked={form.profilPublic} onChange={changer('profilPublic')} />
          <span className="interrupteur-piste" aria-hidden="true" />
          {t('Afficher ma page dans la liste des professeurs')}
        </label>
        {!form.profilPublic && <small className="aide">{t('Votre page est cachée, et vos abonnés ne reçoivent plus d’e-mail à vos nouveaux quiz.')}</small>}
        <MessageErreur erreur={action.erreur} />
        {enregistre && <p className="alerte alerte-succes" role="status">{t('Profil enregistré.')}</p>}
        <div>
          <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={action.envoi}><Icone nom="juste" taille={16} />{' '}{t('Enregistrer')}</button>
        </div>
      </form>
    </>
  )
}
