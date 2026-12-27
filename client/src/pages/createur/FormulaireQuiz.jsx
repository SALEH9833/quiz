import { useId, useState } from 'react'
import { api } from '../../api.js'
import { preparerImage } from '../../outils/images.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Champ } from '../../composants/Champ.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ZoneTexte } from '../../composants/ZoneTexte.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { NIVEAUX } from '../../outils/format.js'
import { t } from '../../outils/langue.js'
import { nomCategorie } from '../../outils/categories.js'

const MODES = [
  { valeur: 'PUBLIC', libelle: t('Quiz'), icone: 'quiz', aide: t('Privé tant que c’est un brouillon (déjà utilisable en classe) ; vous le publiez quand vous voulez, après une vérification automatique.') },
  { valeur: 'EXAMEN', libelle: t('Examen privé'), icone: 'examen', aide: t('Pour les élèves que vous choisissez, en plein écran surveillé. Vous l’ouvrez vous-même.') },
]

// BF-C01 : sert à la création ET à la modification d'un quiz
// enregistrer(champs) doit renvoyer une promesse (l'appel à l'API)
export function FormulaireQuiz({ quiz, enregistrer, libelle }) {
  const categories = useApi('/createur/categories')       // les communes et les miennes
  const [form, setForm] = useState({
    titre: quiz?.titre ?? '',
    description: quiz?.description ?? '',
    niveau: quiz?.niveau ?? 'FACILE',
    categorieId: quiz?.categorieId ?? '',
    mode: quiz?.mode ?? 'PUBLIC',
    image: quiz?.image ?? null,
  })
  const { envoyer, envoi, erreur } = useEnvoi()
  const [enregistre, setEnregistre] = useState(false)
  const changer = (cle) => (e) => {
    setEnregistre(false)
    setForm({ ...form, [cle]: e.target.value })
  }

  function soumettre(e) {
    e.preventDefault()
    const champs = {
      ...form, description: form.description.trim() || null,
      categorieId: form.categorieId || null,                // '' = « Sans catégorie »
    }
    envoyer(() => enregistrer(champs)).then(() => setEnregistre(true)).catch(() => {})
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <MessageErreur erreur={erreur} />
      {enregistre && quiz?.id && <p className="alerte alerte-succes" role="status">{t('Modifications enregistrées')}</p>}
      <fieldset className="choix-mode">
        <legend>{t('Type')}</legend>
        {MODES.map((m) => (
          <label key={m.valeur} className={`choix-mode-option${form.mode === m.valeur ? ' actif' : ''}`}>
            <input type="radio" name="mode" value={m.valeur} checked={form.mode === m.valeur} onChange={changer('mode')} />
            <span className="icone-tuile"><Icone nom={m.icone} /></span>
            <span><strong>{m.libelle}</strong><small>{m.aide}</small></span>
          </label>
        ))}
      </fieldset>
      <Champ label={t('Titre')} required minLength={3} maxLength={120} value={form.titre} onChange={changer('titre')} />
      <ZoneTexte label={t('Description (facultative)')} maxLength={1000} value={form.description} onChange={changer('description')} />
      <ImageDuQuiz image={form.image} changer={(image) => { setEnregistre(false); setForm({ ...form, image }) }} />
      <div className="champs-ligne">
        <div className="champ">
          <label htmlFor="categorie">{t('Catégorie')}</label>
          <select id="categorie" value={form.categorieId} onChange={changer('categorieId')}>
            <option value="">{t('Sans catégorie')}</option>
            {categories.donnees && categories.donnees.categories.some((c) => !c.commune) && (
              <optgroup label={t('Mes catégories')}>
                {categories.donnees.categories.filter((c) => !c.commune).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </optgroup>
            )}
            <optgroup label={t('Catégories communes')}>
              {categories.donnees?.categories.filter((c) => c.commune).map((c) => <option key={c.id} value={c.id}>{nomCategorie(c.nom)}</option>)}
            </optgroup>
          </select>
        </div>
        <div className="champ">
          <label htmlFor="niveau">{t('Niveau')}</label>
          <select id="niveau" value={form.niveau} onChange={changer('niveau')}>
            {NIVEAUX.map((n) => <option key={n.valeur} value={n.valeur}>{n.libelle}</option>)}
          </select>
        </div>
      </div>
      <button type="submit" className="bouton" disabled={envoi}>{envoi ? t('Enregistrement…') : libelle}</button>
    </form>
  )
}

// L'image commune à tout le quiz (schéma, carte, texte à lire…) : ajoutée une seule fois, l'élève la voit
// au-dessus de chaque question. Envoyée depuis l'appareil (réduite avant l'envoi).
function ImageDuQuiz({ image, changer }) {
  const id = useId()
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)

  async function choisir(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setErreur(null)
    setEnvoi(true)
    try {
      const { url } = await api.post('/createur/images', await preparerImage(fichier))
      changer(url)
    } catch (err) {
      setErreur(err)
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="champ choix-image">
      <span className="etiquette-champ">{t('Image pour tout le quiz (facultative)')}</span>
      {image && (
        <div className="apercu-image">
          <img src={image} alt={t('Aperçu de l’image du quiz')} />
          <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => changer(null)}>
            <Icone nom="supprimer" taille={14} />{' '}{t('Retirer l’image')}
          </button>
        </div>
      )}
      <MessageErreur erreur={erreur} />
      <label className="bouton bouton-secondaire bouton-petit bouton-fichier" htmlFor={id} aria-disabled={envoi}>
        <Icone nom="image" taille={16} /> {envoi ? t('Envoi…') : image ? t('Changer d’image') : t('Envoyer une image depuis l’appareil')}
      </label>
      <input id={id} className="visuellement-cache" type="file" accept="image/*" disabled={envoi} onChange={choisir} />
      <small className="aide">{t('Ajoutée une seule fois, elle s’affiche en haut de chaque question (un schéma, une carte, un texte à lire…). Pensez à enregistrer.')}</small>
    </div>
  )
}
