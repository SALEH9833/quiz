import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Champ } from '../../composants/Champ.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { ContenuCours } from '../../composants/ContenuCours.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { preparerImage } from '../../outils/images.js'
import { NIVEAUX } from '../../outils/format.js'

const VIDE = { titre: '', resume: '', module: '', niveau: 'FACILE', image: '', contenu: '', publie: false, quizIds: [] }
const MODELE = `## Introduction

Ce que l'élève va apprendre dans ce cours.

## Les notions

- Une première notion, avec un mot **important**
- Une deuxième notion

\`\`\`
// un exemple de code
console.log("Bonjour");
\`\`\`

> À retenir : une phrase courte.

## Pour s'entraîner

Faites les quiz à droite de la page.`

// Écrire ou modifier un cours ; « nouveau » dans l'adresse pour un cours neuf
export function EditeurCours() {
  const { id } = useParams()
  const nouveau = id === 'nouveau'
  const cours = useApi(nouveau ? null : `/createur/cours/${id}`)
  if (!nouveau && cours.chargement && !cours.donnees) return <Chargement />
  if (!nouveau && cours.erreur) return <><LienRetour to="/createur/cours">Mes cours</LienRetour><MessageErreur erreur={cours.erreur} /></>
  if (!nouveau && !cours.donnees) return null
  return <Formulaire key={id} id={nouveau ? null : id} initial={nouveau ? VIDE : { ...VIDE, ...cours.donnees, image: cours.donnees.image ?? '' }} />
}

function Formulaire({ id, initial }) {
  const naviguer = useNavigate()
  const { state } = useLocation()
  const action = useEnvoi()
  const mesQuiz = useApi('/createur/quiz')
  const modules = useApi('/createur/cours/modules')
  const [form, setForm] = useState(initial)
  const [apercu, setApercu] = useState(false)
  const [image, setImage] = useState({ envoi: false, erreur: null })
  const [message, setMessage] = useState(state?.message ?? null)
  const changer = (champ) => (e) => { setMessage(null); setForm((f) => ({ ...f, [champ]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })) }
  const quizPublics = (mesQuiz.donnees ?? []).filter((q) => q.statut === 'PUBLIE' && q.mode === 'PUBLIC')
  const basculerQuiz = (qid) => setForm((f) => ({ ...f, quizIds: f.quizIds.includes(qid) ? f.quizIds.filter((x) => x !== qid) : [...f.quizIds, qid] }))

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

  function enregistrer(publie) {
    const corps = { ...form, publie, image: form.image || null }
    action.envoyer(() => (id ? api.put(`/createur/cours/${id}`, corps) : api.post('/createur/cours', corps))).then((r) => {
      const texte = r.publie ? 'Cours publié : il est visible de tous.' : 'Brouillon enregistré.'
      setForm((f) => ({ ...f, publie: r.publie }))
      setMessage(texte)
      if (!id) naviguer(`/createur/cours/${r.id}`, { replace: true, state: { message: texte } })
    }).catch(() => {})
  }
  function supprimer() {
    if (!window.confirm(`Supprimer le cours « ${form.titre} » ?`)) return
    action.envoyer(() => api.supprimer(`/createur/cours/${id}`)).then(() => naviguer('/createur/cours', { replace: true })).catch(() => {})
  }

  return (
    <section className="editeur-cours">
      <LienRetour to="/createur/cours">Mes cours</LienRetour>
      <EnTetePage titre={id ? 'Modifier le cours' : 'Nouveau cours'}
        resume={form.publie ? 'Publié : vos modifications sont visibles dès que vous enregistrez.' : 'Brouillon : vous seul le voyez tant qu’il n’est pas publié.'}>
        {id && <a href={`/cours/${id}`} target="_blank" rel="noopener noreferrer" className="bouton bouton-pilule bouton-secondaire"><Icone nom="surveille" taille={16} /> Voir la page</a>}
      </EnTetePage>
      {initial.masque && <p className="alerte alerte-erreur" role="alert">L’administration a masqué ce cours : il n’est plus visible. Écrivez-lui depuis « Messages » pour en parler.</p>}

      <form className="feuille formulaire-cours" onSubmit={(e) => { e.preventDefault(); enregistrer(form.publie) }}>
        <Champ label="Titre" required minLength={3} maxLength={120} value={form.titre} onChange={changer('titre')} placeholder="Ex. Le modèle OSI en 7 couches" />
        <Champ label="Résumé (facultatif)" maxLength={300} value={form.resume} onChange={changer('resume')} placeholder="Une phrase qui donne envie de lire le cours" />
        <div className="grille-deux-champs">
          <div className="champ">
            <label htmlFor="module-cours">Module</label>
            <input id="module-cours" list="modules-cours" required minLength={2} maxLength={100} dir="auto" value={form.module} onChange={changer('module')} placeholder="Ex. Réseaux, Développement web" />
            <datalist id="modules-cours">{modules.donnees?.map((m) => <option key={m} value={m} />)}</datalist>
            <small className="aide">Les élèves cherchent les cours par module : reprenez un nom existant si possible.</small>
          </div>
          <label className="champ">
            <span>Niveau</span>
            <select value={form.niveau} onChange={changer('niveau')}>
              {NIVEAUX.map((n) => <option key={n.valeur} value={n.valeur}>{n.libelle}</option>)}
            </select>
          </label>
        </div>
        <div className="champ">
          <span>Image (facultative)</span>
          <div className="formulaire-annonce-image">
            {form.image && <img src={form.image} alt="" className="apercu-image-cours" />}
            <label className="bouton bouton-secondaire bouton-petit">
              <Icone nom="image" taille={14} /> {image.envoi ? 'Envoi…' : form.image ? 'Changer l’image' : 'Choisir une image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={choisirImage} disabled={image.envoi} />
            </label>
            {form.image && <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setForm((f) => ({ ...f, image: '' }))}><Icone nom="faux" taille={14} /> Retirer</button>}
          </div>
          {image.erreur && <small className="aide erreur">{image.erreur}</small>}
        </div>

        <div className="champ">
          <div className="contenu-cours-entete">
            <label htmlFor="contenu-cours">Contenu</label>
            <div className="segments" role="tablist" aria-label="Écrire ou voir">
              <button type="button" role="tab" aria-selected={!apercu} className={!apercu ? 'actif' : ''} onClick={() => setApercu(false)}>Écrire</button>
              <button type="button" role="tab" aria-selected={apercu} className={apercu ? 'actif' : ''} onClick={() => setApercu(true)}>Aperçu</button>
            </div>
          </div>
          {apercu
            ? <div className="apercu-cours">{form.contenu.trim() ? <ContenuCours texte={form.contenu} /> : <p className="aide">Rien à afficher pour l’instant.</p>}</div>
            : <textarea id="contenu-cours" rows={18} maxLength={30000} dir="auto" value={form.contenu} onChange={changer('contenu')} placeholder={MODELE} className="zone-cours" />}
          <small className="aide">
            Mise en forme : ## Titre, ### Petit titre, - liste, 1. liste numérotée, &gt; à retenir, **gras**, ``` pour du code. Les adresses https:// deviennent des liens. {form.contenu.length} / 30 000
          </small>
          {!form.contenu && <button type="button" className="bouton-lien" onClick={() => setForm((f) => ({ ...f, contenu: MODELE }))}>Partir d’un modèle</button>}
        </div>

        <fieldset className="groupe-champs">
          <legend>Quiz pour s’entraîner</legend>
          {mesQuiz.chargement && !mesQuiz.donnees && <Chargement />}
          {mesQuiz.donnees && quizPublics.length === 0 && <p className="aide">Vos quiz publics publiés apparaîtront ici (un brouillon ou un quiz privé ne peut pas être attaché).</p>}
          <div className="choix-quiz-cours">
            {quizPublics.map((q) => (
              <label key={q.id} className="case">
                <input type="checkbox" checked={form.quizIds.includes(q.id)} onChange={() => basculerQuiz(q.id)} />
                <span dir="auto">{q.titre}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <MessageErreur erreur={action.erreur} />
        {message && <p className="alerte alerte-succes" role="status">{message}</p>}
        <div className="formulaire-cours-boutons">
          {form.publie ? (
            <>
              <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={action.envoi || image.envoi}><Icone nom="juste" taille={16} /> Enregistrer</button>
              <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={action.envoi} onClick={() => enregistrer(false)}>Repasser en brouillon</button>
            </>
          ) : (
            <>
              <button type="button" className="bouton bouton-pilule bouton-citron" disabled={action.envoi || image.envoi} onClick={() => enregistrer(true)}><Icone nom="annonce" taille={16} /> Publier</button>
              <button type="submit" className="bouton bouton-pilule bouton-secondaire" disabled={action.envoi || image.envoi}>Enregistrer le brouillon</button>
            </>
          )}
          {id && <button type="button" className="bouton bouton-pilule bouton-danger" disabled={action.envoi} onClick={supprimer}><Icone nom="supprimer" taille={16} /> Supprimer</button>}
        </div>
      </form>
    </section>
  )
}
