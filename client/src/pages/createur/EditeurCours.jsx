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
import { CHAPITRES_MAX, CHAPITRE_MAX, FORMATS_COURS, decouperEnChapitres, lireFichierCours } from '../../outils/importCours.js'
import { LOCALE, t, pluriel } from '../../outils/langue.js'

const VIDE = { titre: '', resume: '', module: '', niveau: 'FACILE', image: '', contenu: '', publie: false, quizIds: [], categorieId: '', chapitres: [] }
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

:::exercice
Écrivez une ligne qui affiche votre prénom.
:::

:::solution
console.log("Saleh");
:::

## Pour s'entraîner

Faites les quiz à droite de la page.`

// Écrire ou modifier un cours ; « nouveau » dans l'adresse pour un cours neuf
export function EditeurCours() {
  const { id } = useParams()
  const nouveau = id === 'nouveau'
  const cours = useApi(nouveau ? null : `/createur/cours/${id}`)
  if (!nouveau && cours.chargement && !cours.donnees) return <Chargement />
  if (!nouveau && cours.erreur) return <><LienRetour to="/createur/cours">{t('Mes cours')}</LienRetour><MessageErreur erreur={cours.erreur} /></>
  if (!nouveau && !cours.donnees) return null
  return <Formulaire key={id} id={nouveau ? null : id} initial={nouveau ? VIDE : {
    ...VIDE, ...cours.donnees, image: cours.donnees.image ?? '', categorieId: cours.donnees.categorieId ?? '',
    chapitres: (cours.donnees.chapitres ?? []).map((c) => ({ ...c, cle: nouvelleCle(), quizId: c.quizId ?? '' })),
  }} />
}

function Formulaire({ id, initial }) {
  const naviguer = useNavigate()
  const { state } = useLocation()
  const action = useEnvoi()
  const mesQuiz = useApi('/createur/quiz')
  const modules = useApi('/createur/cours/modules')
  const categories = useApi('/createur/categories')
  const domaines = (categories.donnees?.categories ?? []).filter((c) => c.commune)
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
      setImage({ envoi: false, erreur: err.message ?? t('Image refusée') })
    }
  }

  function enregistrer(publie) {
    const corps = {
      ...form, publie, image: form.image || null, categorieId: form.categorieId || null,
      // Un mini-quiz qui n'est plus public (repassé en brouillon, retiré…) est enlevé du chapitre
      chapitres: form.chapitres.map(({ titre, niveau, contenu, quizId }) => ({
        titre, niveau, contenu, quizId: quizId && (!mesQuiz.donnees || quizPublics.some((q) => q.id === quizId)) ? quizId : null,
      })),
    }
    action.envoyer(() => (id ? api.put(`/createur/cours/${id}`, corps) : api.post('/createur/cours', corps))).then((r) => {
      const texte = r.publie ? t('Cours publié : il est visible de tous.') : t('Brouillon enregistré.')
      setForm((f) => ({ ...f, publie: r.publie }))
      setMessage(texte)
      if (!id) naviguer(`/createur/cours/${r.id}`, { replace: true, state: { message: texte } })
    }).catch(() => {})
  }
  function supprimer() {
    if (!window.confirm(t('Supprimer le cours « {titre} » ?', { titre: form.titre }))) return
    action.envoyer(() => api.supprimer(`/createur/cours/${id}`)).then(() => naviguer('/createur/cours', { replace: true })).catch(() => {})
  }

  return (
    <section className="editeur-cours">
      <LienRetour to="/createur/cours">{t('Mes cours')}</LienRetour>
      <EnTetePage titre={id ? t('Modifier le cours') : t('Nouveau cours')}
        resume={form.publie ? t('Publié : vos modifications sont visibles dès que vous enregistrez.') : t('Brouillon : vous seul le voyez tant qu’il n’est pas publié.')}>
        {id && <a href={`/cours/${id}`} target="_blank" rel="noopener noreferrer" className="bouton bouton-pilule bouton-secondaire"><Icone nom="surveille" taille={16} />{' '}{t('Voir la page')}</a>}
      </EnTetePage>
      {initial.masque && <p className="alerte alerte-erreur" role="alert">{t('L’administration a masqué ce cours : il n’est plus visible. Écrivez-lui depuis « Messages » pour en parler.')}</p>}

      <form className="feuille formulaire-cours" onSubmit={(e) => { e.preventDefault(); enregistrer(form.publie) }}>
        <Champ label={t('Titre')} required minLength={3} maxLength={120} value={form.titre} onChange={changer('titre')} placeholder={t('Ex. Le modèle OSI en 7 couches')} />
        <Champ label={t('Résumé (facultatif)')} maxLength={300} value={form.resume} onChange={changer('resume')} placeholder={t('Une phrase qui donne envie de lire le cours')} />
        <div className="grille-deux-champs">
          <label className="champ">
            <span>{t('Domaine')}</span>
            <select value={form.categorieId} onChange={changer('categorieId')}>
              <option value="">{t('Aucun')}</option>
              {domaines.map((d) => <option key={d.id} value={d.id}>{d.nom}</option>)}
            </select>
            <small className="aide">{t('Le grand thème : les élèves choisissent un domaine, puis un module.')}</small>
          </label>
          <div className="champ">
            <label htmlFor="module-cours">{t('Module')}</label>
            <input id="module-cours" list="modules-cours" required minLength={2} maxLength={100} dir="auto" value={form.module} onChange={changer('module')} placeholder={t('Ex. Réseaux, Développement web')} />
            <datalist id="modules-cours">{modules.donnees?.map((m) => <option key={m} value={m} />)}</datalist>
            <small className="aide">{t('Les élèves cherchent les cours par module : reprenez un nom existant si possible.')}</small>
          </div>
        </div>
        <label className="champ champ-court">
          <span>{t('Niveau du cours')}</span>
          <select value={form.niveau} onChange={changer('niveau')}>
            {NIVEAUX.map((n) => <option key={n.valeur} value={n.valeur}>{n.libelle}</option>)}
          </select>
        </label>
        <ImportCours domaines={domaines} remplir={(r, domaineId) => { setMessage(null); setForm((f) => ({
          ...f, titre: f.titre || r.titre.slice(0, 120), contenu: f.contenu ? f.contenu : r.contenu,
          resume: f.resume || r.resume, module: f.module || r.module, niveau: f.titre ? f.niveau : r.niveau || f.niveau,
          categorieId: f.categorieId || domaineId,
          chapitres: [...f.chapitres, ...r.chapitres.map((c) => ({ ...c, cle: nouvelleCle(), quizId: '' }))].slice(0, CHAPITRES_MAX),
        })) }} />
        <div className="champ">
          <span>{t('Image (facultative)')}</span>
          <div className="formulaire-annonce-image">
            {form.image && <img src={form.image} alt="" className="apercu-image-cours" />}
            <label className="bouton bouton-secondaire bouton-petit">
              <Icone nom="image" taille={14} /> {image.envoi ? t('Envoi…') : form.image ? t('Changer l’image') : t('Choisir une image')}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={choisirImage} disabled={image.envoi} />
            </label>
            {form.image && <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setForm((f) => ({ ...f, image: '' }))}><Icone nom="faux" taille={14} />{' '}{t('Retirer')}</button>}
          </div>
          {image.erreur && <small className="aide erreur">{image.erreur}</small>}
        </div>

        <div className="champ">
          <div className="contenu-cours-entete">
            <label htmlFor="contenu-cours">{form.chapitres.length ? t('Introduction') : t('Contenu')}</label>
            <div className="segments" role="tablist" aria-label={t('Écrire ou voir')}>
              <button type="button" role="tab" aria-selected={!apercu} className={!apercu ? 'actif' : ''} onClick={() => setApercu(false)}>{t('Écrire')}</button>
              <button type="button" role="tab" aria-selected={apercu} className={apercu ? 'actif' : ''} onClick={() => setApercu(true)}>{t('Aperçu')}</button>
            </div>
          </div>
          {apercu
            ? <div className="apercu-cours">{form.contenu.trim() ? <ContenuCours texte={form.contenu} /> : <p className="aide">{t('Rien à afficher pour l’instant.')}</p>}</div>
            : <textarea id="contenu-cours" rows={18} maxLength={30000} dir="auto" value={form.contenu} onChange={changer('contenu')} placeholder={MODELE} className="zone-cours" />}
          <small className="aide">
            {t('Mise en forme : ## Titre, ### Petit titre, - liste, 1. liste numérotée, > à retenir, **gras**, ``` pour du code, :::exercice puis ::: pour un exercice, :::solution puis ::: pour une solution cachée (aussi :::astuce, :::attention), :::terminal js (ou python, sql, html) puis ::: pour un terminal où l’élève essaie du code, :::question puis ::: pour un petit test corrigé tout de suite (réponses - [x] juste, - [ ] fausse, ou trou [[réponse]]). Les adresses https:// deviennent des liens.')}{' '}{form.contenu.length} / 30 000
          </small>
          {!form.contenu && <button type="button" className="bouton-lien" onClick={() => setForm((f) => ({ ...f, contenu: MODELE }))}>{t('Partir d’un modèle')}</button>}
        </div>

        <Chapitres chapitres={form.chapitres} quizPublics={quizPublics}
          changer={(chapitres) => { setMessage(null); setForm((f) => ({ ...f, chapitres })) }} />

        <fieldset className="groupe-champs">
          <legend>{t('Quiz pour s’entraîner (tout le cours)')}</legend>
          {mesQuiz.chargement && !mesQuiz.donnees && <Chargement />}
          {mesQuiz.donnees && quizPublics.length === 0 && <p className="aide">{t('Vos quiz publics publiés apparaîtront ici (un brouillon ou un quiz privé ne peut pas être attaché).')}</p>}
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
              <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={action.envoi || image.envoi}><Icone nom="juste" taille={16} />{' '}{t('Enregistrer')}</button>
              <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={action.envoi} onClick={() => enregistrer(false)}>{t('Repasser en brouillon')}</button>
            </>
          ) : (
            <>
              <button type="button" className="bouton bouton-pilule bouton-citron" disabled={action.envoi || image.envoi} onClick={() => enregistrer(true)}><Icone nom="annonce" taille={16} />{' '}{t('Publier')}</button>
              <button type="submit" className="bouton bouton-pilule bouton-secondaire" disabled={action.envoi || image.envoi}>{t('Enregistrer le brouillon')}</button>
            </>
          )}
          {id && <button type="button" className="bouton bouton-pilule bouton-danger" disabled={action.envoi} onClick={supprimer}><Icone nom="supprimer" taille={16} />{' '}{t('Supprimer')}</button>}
        </div>
      </form>
    </section>
  )
}

let compteurCle = 0
const nouvelleCle = () => `ch${++compteurCle}`
const CHAPITRE_VIDE = { titre: '', niveau: 'FACILE', contenu: '', quizId: '' }

// Les petits tests (corrigés tout de suite) et les terminaux à insérer dans un chapitre
const TESTS = [
  { cle: 'qcm', nom: t('Test à choix'), modele: t(':::question Quelle balise crée un paragraphe ?\n- [ ] <h1>\n- [x] <p>\n- [ ] <br>\n--- explication\np veut dire « paragraph ».\n:::') },
  { cle: 'trous', nom: t('Test à compléter'), modele: t(':::question Complétez pour afficher Bonjour dans la console\nconsole.[[log]]("Bonjour");\n:::') },
]
const TERMINAUX = [
  { cle: 'js', nom: 'JavaScript', modele: ':::terminal js\nconst prenom = "Saleh";\nconsole.log("Bonjour " + prenom);\n--- attendu\nBonjour Saleh\n:::' },
  { cle: 'python', nom: 'Python', modele: ':::terminal python\nfor i in range(1, 4):\n    print(i * i)\n--- attendu\n1\n4\n9\n:::' },
  { cle: 'sql', nom: 'SQL', modele: ':::terminal sql\nSELECT nom, ville FROM eleve WHERE ville = \'Safi\';\n--- base\nCREATE TABLE eleve (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT);\nINSERT INTO eleve (nom, ville) VALUES (\'Yasmine\', \'Safi\'), (\'Omar\', \'Rabat\'), (\'Salma\', \'Safi\');\n:::' },
  { cle: 'html', nom: 'HTML / CSS', modele: ':::terminal html\n<h1 style="color: teal">Ma première page</h1>\n<p>Modifiez le texte puis cliquez sur Afficher.</p>\n:::' },
]

// Importer un fichier (PDF, texte, Markdown, HTML) ou coller un texte : il est découpé en chapitres,
// ajoutés à la suite de ceux qui existent déjà. Rien n'est enregistré tant qu'on n'a pas cliqué sur Enregistrer.
// « Réseaux », « reseaux » : le même domaine
const cle = (nom) => String(nom).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

function ImportCours({ remplir, domaines }) {
  const [etat, setEtat] = useState({ envoi: false, erreur: null, bilan: null })
  const [colle, setColle] = useState('')

  function appliquer(r) {
    const domaine = r.domaine ? domaines.find((d) => cle(d.nom) === cle(r.domaine)) : null
    remplir(r, domaine?.id ?? '')
    if (r.domaine && !domaine) r.avertissements.push(t('Le domaine « {domaine} » n’existe pas encore : choisissez-en un dans la liste, ou demandez à l’administration de le créer.', { domaine: r.domaine }))
    const bilan = [(r.contenu ? t('{chapitres}, avec une introduction.', { chapitres: pluriel(r.chapitres.length, 'chapitre ajouté', 'chapitres ajoutés') }) : t('{chapitres}.', { chapitres: pluriel(r.chapitres.length, 'chapitre ajouté', 'chapitres ajoutés') })),
      t('Vérifiez les titres et les niveaux proposés, puis enregistrez.'), ...r.avertissements]
    setEtat({ envoi: false, erreur: null, bilan })
  }
  async function choisir(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setEtat({ envoi: true, erreur: null, bilan: null })
    try {
      appliquer(await lireFichierCours(fichier))
    } catch (err) {
      setEtat({ envoi: false, erreur: err.message || t('Lecture impossible'), bilan: null })
    }
  }

  return (
    <details className="groupe-champs import-cours">
      <summary><Icone nom="telecharger" taille={16} />{' '}{t('Importer un cours (PDF, texte, HTML) ou coller un texte')}</summary>
      <p className="aide">
        {t('Chaque grand titre devient un chapitre : « # Titre » dans un texte, un titre principal en HTML, une ligne en gros caractères dans un PDF (ou « Chapitre 2 : … »). Ce qui vient avant devient l’introduction. Le fichier reste sur votre appareil.')}
      </p>
      <label className="bouton bouton-secondaire bouton-petit">
        <Icone nom="pdf" taille={14} /> {etat.envoi ? t('Lecture…') : t('Choisir un fichier')}
        <input type="file" accept={FORMATS_COURS} hidden onChange={choisir} disabled={etat.envoi} />
      </label>
      <label className="champ">
        <span>{t('Ou collez le texte du cours')}</span>
        <textarea rows={6} dir="auto" value={colle} onChange={(e) => setColle(e.target.value)}
          placeholder={t('# Chapitre 1 : Les bases\nLe texte du chapitre…\n\n# Chapitre 2 : Pour aller plus loin\n…')} />
      </label>
      <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={!colle.trim()}
        onClick={() => { appliquer(decouperEnChapitres(colle)); setColle('') }}>
        <Icone nom="liste" taille={14} />{' '}{t('Découper en chapitres')}
      </button>
      {etat.erreur && <p className="alerte alerte-erreur" role="alert">{etat.erreur}</p>}
      {etat.bilan && <div className="alerte alerte-succes" role="status">{etat.bilan.map((l) => <p key={l}>{l}</p>)}</div>}
    </details>
  )
}

// Les chapitres : titre, niveau, texte (écrire / aperçu) et mini-quiz ; on les ajoute, déplace, retire
function Chapitres({ chapitres, quizPublics, changer }) {
  const modifier = (i, champ, valeur) => changer(chapitres.map((c, j) => (j === i ? { ...c, [champ]: valeur } : c)))
  const deplacer = (i, sens) => {
    const j = i + sens
    if (j < 0 || j >= chapitres.length) return
    const copie = [...chapitres];
    [copie[i], copie[j]] = [copie[j], copie[i]]
    changer(copie)
  }
  const retirer = (i) => {
    if (chapitres[i].contenu.trim() && !window.confirm(t('Retirer le chapitre « {v1} » ?', { v1: chapitres[i].titre || i + 1 }))) return
    changer(chapitres.filter((_, j) => j !== i))
  }
  return (
    <fieldset className="groupe-champs chapitres-editeur">
      <legend>{t('Chapitres (')}{chapitres.length} / {CHAPITRES_MAX})</legend>
      <p className="aide">
        {t('Découpez le cours en chapitres, du plus facile au plus difficile. Chacun peut avoir un mini-quiz (un de vos quiz publics) pour vérifier ce que l’élève a compris. Sans chapitre, le cours reste une seule page comme avant.')}
      </p>
      {chapitres.map((c, i) => <ChapitreEditeur key={c.cle} chapitre={c} numero={i + 1} total={chapitres.length}
        quizPublics={quizPublics} modifier={(champ, v) => modifier(i, champ, v)} deplacer={(sens) => deplacer(i, sens)} retirer={() => retirer(i)} />)}
      {chapitres.length < CHAPITRES_MAX && (
        <button type="button" className="bouton bouton-secondaire" onClick={() => changer([...chapitres, { ...CHAPITRE_VIDE, cle: nouvelleCle() }])}>
          <Icone nom="plus" taille={16} />{' '}{t('Ajouter un chapitre')}
        </button>
      )}
    </fieldset>
  )
}

function ChapitreEditeur({ chapitre: c, numero, total, quizPublics, modifier, deplacer, retirer }) {
  const [apercu, setApercu] = useState(false)
  const id = `chapitre-${c.cle}`
  return (
    <div className="carte chapitre-editeur">
      <div className="chapitre-editeur-haut">
        <span className="chapitre-editeur-numero">{numero}</span>
        <input aria-label={t('Titre du chapitre {numero}', { numero })} required minLength={2} maxLength={120} dir="auto" value={c.titre}
          onChange={(e) => modifier('titre', e.target.value)} placeholder={t('Titre du chapitre')} />
        <select aria-label={t('Niveau du chapitre {numero}', { numero })} value={c.niveau} onChange={(e) => modifier('niveau', e.target.value)}>
          {NIVEAUX.map((n) => <option key={n.valeur} value={n.valeur}>{n.libelle}</option>)}
        </select>
        <div className="chapitre-editeur-actions">
          <button type="button" className="bouton-icone" aria-label={t('Monter')} disabled={numero === 1} onClick={() => deplacer(-1)}><Icone nom="triMonte" taille={16} /></button>
          <button type="button" className="bouton-icone" aria-label={t('Descendre')} disabled={numero === total} onClick={() => deplacer(1)}><Icone nom="triDescend" taille={16} /></button>
          <button type="button" className="bouton-icone" aria-label={t('Retirer le chapitre {numero}', { numero })} onClick={retirer}><Icone nom="supprimer" taille={16} /></button>
        </div>
      </div>
      <div className="contenu-cours-entete">
        <label htmlFor={id}>{t('Texte du chapitre')}</label>
        <div className="segments" role="tablist" aria-label={t('Écrire ou voir')}>
          <button type="button" role="tab" aria-selected={!apercu} className={!apercu ? 'actif' : ''} onClick={() => setApercu(false)}>{t('Écrire')}</button>
          <button type="button" role="tab" aria-selected={apercu} className={apercu ? 'actif' : ''} onClick={() => setApercu(true)}>{t('Aperçu')}</button>
        </div>
      </div>
      {apercu
        ? <div className="apercu-cours">{c.contenu.trim() ? <ContenuCours texte={c.contenu} /> : <p className="aide">{t('Rien à afficher pour l’instant.')}</p>}</div>
        : <textarea id={id} rows={10} maxLength={CHAPITRE_MAX} dir="auto" value={c.contenu} onChange={(e) => modifier('contenu', e.target.value)} className="zone-cours" />}
      <div className="boutons-terminaux">
        <small className="aide">{t('Ajouter un petit test après la partie :')}</small>
        {TESTS.map((tx) => (
          <button key={tx.cle} type="button" className="bouton bouton-secondaire bouton-petit"
            onClick={() => { setApercu(false); modifier('contenu', `${c.contenu.replace(/\s+$/, '')}${c.contenu.trim() ? '\n\n' : ''}${tx.modele}\n`) }}>
            <Icone nom="eclair" taille={14} /> {tx.nom}
          </button>
        ))}
      </div>
      <div className="boutons-terminaux">
        <small className="aide">{t('Ajouter un terminal d’entraînement :')}</small>
        {TERMINAUX.map((tx) => (
          <button key={tx.cle} type="button" className="bouton bouton-secondaire bouton-petit"
            onClick={() => { setApercu(false); modifier('contenu', `${c.contenu.replace(/\s+$/, '')}${c.contenu.trim() ? '\n\n' : ''}${tx.modele}\n`) }}>
            <Icone nom="plus" taille={14} /> {tx.nom}
          </button>
        ))}
      </div>
      <small className="aide">{c.contenu.length.toLocaleString(LOCALE)} / {CHAPITRE_MAX.toLocaleString(LOCALE)}</small>
      <label className="champ">
        <span>{t('Mini-quiz du chapitre (facultatif)')}</span>
        <select value={c.quizId} onChange={(e) => modifier('quizId', e.target.value)}>
          <option value="">{t('Aucun')}</option>
          {quizPublics.map((q) => <option key={q.id} value={q.id}>{q.titre}</option>)}
        </select>
      </label>
    </div>
  )
}
