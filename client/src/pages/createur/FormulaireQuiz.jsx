import { useState } from 'react'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Champ } from '../../composants/Champ.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ZoneTexte } from '../../composants/ZoneTexte.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { NIVEAUX } from '../../outils/format.js'

const MODES = [
  { valeur: 'PUBLIC', libelle: 'Quiz public', icone: 'quiz', aide: 'Dans le catalogue et les classements, après validation par un administrateur.' },
  { valeur: 'EXAMEN', libelle: 'Examen privé', icone: 'examen', aide: 'Pour les élèves que vous choisissez, en plein écran surveillé. Vous l’ouvrez vous-même.' },
]

// BF-C01 : sert à la création ET à la modification d'un quiz
// enregistrer(champs) doit renvoyer une promesse (l'appel à l'API)
export function FormulaireQuiz({ quiz, enregistrer, libelle }) {
  const categories = useApi('/createur/categories')       // les communes et les miennes
  const [form, setForm] = useState({
    titre: quiz?.titre ?? '',
    description: quiz?.description ?? '',
    niveau: quiz?.niveau ?? 'FACILE',
    tempsParQuestion: quiz?.tempsParQuestion ?? 30,
    categorieId: quiz?.categorieId ?? '',
    mode: quiz?.mode ?? 'PUBLIC',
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
      ...form, tempsParQuestion: Number(form.tempsParQuestion), description: form.description.trim() || null,
      categorieId: form.categorieId || null,                // '' = « Sans catégorie »
    }
    envoyer(() => enregistrer(champs)).then(() => setEnregistre(true)).catch(() => {})
  }

  return (
    <form className="carte formulaire" onSubmit={soumettre}>
      <MessageErreur erreur={erreur} />
      {enregistre && quiz?.id && <p className="alerte alerte-succes" role="status">Modifications enregistrées</p>}
      <fieldset className="choix-mode">
        <legend>Type</legend>
        {MODES.map((m) => (
          <label key={m.valeur} className={`choix-mode-option${form.mode === m.valeur ? ' actif' : ''}`}>
            <input type="radio" name="mode" value={m.valeur} checked={form.mode === m.valeur} onChange={changer('mode')} />
            <span className="icone-tuile"><Icone nom={m.icone} /></span>
            <span><strong>{m.libelle}</strong><small>{m.aide}</small></span>
          </label>
        ))}
      </fieldset>
      <Champ label="Titre" required minLength={3} maxLength={120} value={form.titre} onChange={changer('titre')} />
      <ZoneTexte label="Description (facultative)" maxLength={1000} value={form.description} onChange={changer('description')} />
      <div className="champs-ligne">
        <div className="champ">
          <label htmlFor="categorie">Catégorie</label>
          <select id="categorie" value={form.categorieId} onChange={changer('categorieId')}>
            <option value="">Sans catégorie</option>
            {categories.donnees && categories.donnees.categories.some((c) => !c.commune) && (
              <optgroup label="Mes catégories">
                {categories.donnees.categories.filter((c) => !c.commune).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </optgroup>
            )}
            <optgroup label="Catégories communes">
              {categories.donnees?.categories.filter((c) => c.commune).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </optgroup>
          </select>
        </div>
        <div className="champ">
          <label htmlFor="niveau">Niveau</label>
          <select id="niveau" value={form.niveau} onChange={changer('niveau')}>
            {NIVEAUX.map((n) => <option key={n.valeur} value={n.valeur}>{n.libelle}</option>)}
          </select>
        </div>
        <Champ label="Secondes par question" type="number" min={5} max={120} step={1} required
          value={form.tempsParQuestion} onChange={changer('tempsParQuestion')} />
      </div>
      <button type="submit" className="bouton" disabled={envoi}>{envoi ? 'Enregistrement…' : libelle}</button>
    </form>
  )
}
