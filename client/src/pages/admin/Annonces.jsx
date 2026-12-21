import { useState } from 'react'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Champ } from '../../composants/Champ.jsx'
import { ZoneTexte } from '../../composants/ZoneTexte.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { CarteAnnonce } from '../../composants/AnnonceSite.jsx'
import { oublierAnnoncesSite } from '../../outils/annonces.js'
import { preparerImage } from '../../outils/images.js'
import { formaterDateCourte, pluriel } from '../../outils/format.js'

const VIDE = { titre: '', texte: '', lien: '', bouton: '', image: '', active: true, reactions: true }

// Les annonces du site : « À la une » sur l'accueil, et dans les emplacements d'annonce quand aucune régie n'est configurée
export function Annonces() {
  const liste = useApi('/admin/annonces')
  const action = useEnvoi()
  const [form, setForm] = useState(null)          // null = fermé ; { id? , ...champs }

  const annonces = liste.donnees ?? []
  const apres = () => { oublierAnnoncesSite(); liste.recharger() }

  function enregistrer(e) {
    e.preventDefault()
    const { id, ...champs } = form
    const corps = { ...champs, lien: champs.lien || null, bouton: champs.bouton || null, image: champs.image || null }
    action.envoyer(() => (id ? api.patch(`/admin/annonces/${id}`, corps) : api.post('/admin/annonces', corps)))
      .then(() => { setForm(null); apres() }).catch(() => {})
  }
  function basculer(a) {
    action.envoyer(() => api.patch(`/admin/annonces/${a.id}`, { active: !a.active })).then(apres).catch(() => {})
  }
  function supprimer(a) {
    if (!window.confirm(`Supprimer l’annonce « ${a.titre} » ?`)) return
    action.envoyer(() => api.delete(`/admin/annonces/${a.id}`)).then(apres).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre="Annonces" resume="Les annonces actives s’affichent sur l’accueil, dans la bande « À la une », et dans les emplacements d’annonce des pages publiques.">
        <button type="button" className="bouton bouton-pilule bouton-citron" onClick={() => setForm({ ...VIDE })}>
          <Icone nom="plus" taille={16} /> Nouvelle annonce
        </button>
      </EnTetePage>
      <MessageErreur erreur={action.erreur ?? liste.erreur} reessayer={liste.erreur ? liste.recharger : undefined} />

      {form && <Formulaire form={form} setForm={setForm} enregistrer={enregistrer} envoi={action.envoi} />}

      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees && annonces.length === 0 && !form && (
        <EtatVide icone="annonce" titre="Aucune annonce" texte="Une nouveauté, un concours, un événement ? Écrivez votre première annonce." />
      )}
      {annonces.length > 0 && (
        <>
          <p className="liste-compte">{pluriel(annonces.filter((a) => a.active).length, 'annonce active', 'annonces actives')} sur {annonces.length}</p>
          <ul className="liste-annonces">
            {annonces.map((a) => (
              <li key={a.id} className={a.active ? '' : 'inactive'}>
                <CarteAnnonce annonce={a} compacte />
                <div className="liste-annonces-actions">
                  <span className={`badge ${a.active ? 'statut-publie' : 'statut-brouillon'}`}>{a.active ? 'Active' : 'Masquée'}</span>
                  {!a.reactions && <span className="badge statut-brouillon">Information seulement</span>}
                  <small>Créée le {formaterDateCourte(a.creeLe)}</small>
                  <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={() => basculer(a)}>
                    <Icone nom={a.active ? 'masque' : 'surveille'} taille={14} /> {a.active ? 'Masquer' : 'Afficher'}
                  </button>
                  <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setForm({ ...VIDE, ...a, lien: a.lien ?? '', bouton: a.bouton ?? '', image: a.image ?? '' })}>
                    <Icone nom="modifier" taille={14} /> Modifier
                  </button>
                  <button type="button" className="bouton bouton-danger bouton-petit" disabled={action.envoi} onClick={() => supprimer(a)}>
                    <Icone nom="supprimer" taille={14} /> Supprimer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function Formulaire({ form, setForm, enregistrer, envoi }) {
  const changer = (champ) => (e) => setForm((f) => ({ ...f, [champ]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const [image, setImage] = useState({ envoi: false, erreur: null })

  async function choisirImage(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setImage({ envoi: true, erreur: null })
    try {
      const { url } = await api.post('/createur/images', await preparerImage(fichier))
      setForm((f) => ({ ...f, image: url }))
      setImage({ envoi: false, erreur: null })
    } catch (err) {
      setImage({ envoi: false, erreur: err.message ?? 'Image refusée' })
    }
  }

  return (
    <form className="feuille formulaire-annonce" onSubmit={enregistrer}>
      <div className="formulaire-annonce-champs">
        <h2>{form.id ? 'Modifier l’annonce' : 'Nouvelle annonce'}</h2>
        <Champ label="Titre" required minLength={3} maxLength={80} value={form.titre} onChange={changer('titre')} placeholder="Ex. Concours de quiz en janvier" />
        <ZoneTexte label="Texte" maxLength={280} value={form.texte} onChange={changer('texte')} aide={`${form.texte.length} / 280`} />
        <Champ label="Lien du bouton (facultatif)" maxLength={500} value={form.lien} onChange={changer('lien')}
          placeholder="https://… ou /a-propos" aide="Une adresse https://… ou une page du site, comme /a-propos ou /rejoindre." />
        <Champ label="Texte du bouton" maxLength={30} value={form.bouton} onChange={changer('bouton')} placeholder="En savoir plus" />
        <div className="champ">
          <span>Image (facultative)</span>
          <div className="formulaire-annonce-image">
            <label className="bouton bouton-secondaire bouton-petit">
              <Icone nom="image" taille={14} /> {image.envoi ? 'Envoi…' : form.image ? 'Changer l’image' : 'Choisir une image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={choisirImage} disabled={image.envoi} />
            </label>
            {form.image && (
              <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setForm((f) => ({ ...f, image: '' }))}>
                <Icone nom="faux" taille={14} /> Retirer
              </button>
            )}
          </div>
          {image.erreur && <small className="aide erreur">{image.erreur}</small>}
        </div>
        <label className="interrupteur">
          <input type="checkbox" role="switch" checked={form.active} onChange={changer('active')} />
          <span className="interrupteur-piste" aria-hidden="true" />
          Afficher sur le site
        </label>
        <label className="interrupteur">
          <input type="checkbox" role="switch" checked={form.reactions} onChange={changer('reactions')} />
          <span className="interrupteur-piste" aria-hidden="true" />
          Permettre j’aime et commentaires
        </label>
        {!form.reactions && <small className="aide">Seulement une information : personne ne peut réagir ni commenter.</small>}
        <div className="formulaire-annonce-boutons">
          <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={envoi || image.envoi}>
            <Icone nom="juste" taille={16} /> Enregistrer
          </button>
          <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={() => setForm(null)}>Annuler</button>
        </div>
      </div>
      <div className="formulaire-annonce-apercu">
        <p className="surtitre">Aperçu</p>
        <CarteAnnonce annonce={{ ...form, titre: form.titre || 'Titre de l’annonce' }} />
      </div>
    </form>
  )
}
