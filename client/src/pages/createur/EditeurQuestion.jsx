import { useId, useState } from 'react'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { dureesAvec } from '../../outils/duree.js'
import { Champ } from '../../composants/Champ.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ZoneTexte } from '../../composants/ZoneTexte.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { TYPES_QUESTION } from '../../outils/statuts.js'
import { lireNombre } from '../../outils/nombre.js'
import { compterTrous, reconstruire } from '../../outils/trous.js'
import { preparerImage } from '../../outils/images.js'
import { api } from '../../api.js'
import { idUnique } from '../../outils/id.js'
import { formaterDuree } from '../../outils/format.js'
import { formaterPoints, lirePoints } from '../../outils/note.js'
import { TexteMath } from '../../composants/TexteMath.jsx'
import { t } from '../../outils/langue.js'

const nouvelleReponse = (texte = '', estCorrecte = false, image = null) => ({ cle: idUnique(), texte, estCorrecte, image })
// Une image par réponse : QCM et sondage (« choisissez le bon schéma »)
const AVEC_IMAGES = ['QCM_UNIQUE', 'QCM_MULTIPLE', 'SONDAGE']
const VRAI_FAUX = () => [nouvelleReponse('Vrai', true), nouvelleReponse('Faux')]

// Les règles RG-06 à RG-08, vérifiées AVANT l'envoi pour un message immédiat (le serveur revérifie)
function verifier({ type, reponses, marge, enonce }) {
  if (type === 'TROUS') {
    const n = compterTrous(enonce)
    if (n === 0) return t('Mettez au moins un mot entre crochets, ex. : le port [443].')
    return n > 6 ? t('6 trous au plus.') : null
  }
  if (type === 'NUMERIQUE') {
    if (lireNombre(reponses[0]?.texte) === null) return t('La valeur attendue doit être un nombre (ex. 42, 3,14, -0,5).')
    if (String(marge).trim() !== '' && !(lireNombre(marge) >= 0)) return t('La marge doit être un nombre positif ou nul.')
    return null
  }
  const bonnes = reponses.filter((r) => r.estCorrecte).length
  const images = AVEC_IMAGES.includes(type)
  if (reponses.some((r) => !r.texte.trim() && !(images && r.image))) return images ? t('Chaque réponse doit avoir un texte ou une image.') : t('Chaque réponse doit avoir un texte.')
  if (type === 'SONDAGE') return reponses.length >= 2 && reponses.length <= 6 ? null : t('Il faut de 2 à 6 choix.')
  if (type === 'ORDRE') return reponses.length >= 2 && reponses.length <= 6 ? null : t('Il faut de 2 à 6 éléments à ranger.')
  if (type === 'REPONSE_COURTE') return reponses.length >= 1 && reponses.length <= 6 ? null : t('Il faut de 1 à 6 réponses acceptées.')
  if (type === 'VRAI_FAUX') return bonnes === 1 ? null : t('Indiquez si la bonne réponse est Vrai ou Faux.')
  if (reponses.length < 2 || reponses.length > 6) return t('Il faut de 2 à 6 réponses.')
  if (type === 'QCM_UNIQUE' && bonnes !== 1) return t('Cochez exactement une bonne réponse.')
  if (type === 'QCM_MULTIPLE' && bonnes < 2) return t('Cochez au moins deux bonnes réponses (sinon, choisissez « une seule bonne réponse »).')
  return null
}

// BF-C02, BF-C03 : ajouter ou modifier une question
export function EditeurQuestion({ question, enregistrer, annuler }) {
  const [type, setType] = useState(question?.type ?? 'QCM_UNIQUE')
  // Texte à trous : on remet les mots entre crochets pour les modifier
  const [enonce, setEnonce] = useState(question?.type === 'TROUS' ? reconstruire(question.enonce, question.reponses) : question?.enonce ?? '')
  const [extraitCode, setExtraitCode] = useState(question?.extraitCode ?? '')
  const [image, setImage] = useState(question?.image ?? '')
  const [explication, setExplication] = useState(question?.explication ?? '')
  const [temps, setTemps] = useState(question?.temps ?? 30)          // secondes pour répondre, 30 par défaut
  const [points, setPoints] = useState(formaterPoints(question?.bareme ?? 1))   // le barème : 1 point par défaut
  const [reponses, setReponses] = useState(() =>
    question ? question.reponses.map((r) => nouvelleReponse(r.texte, r.estCorrecte, r.image ?? null)) : [nouvelleReponse(), nouvelleReponse(), nouvelleReponse()]
  )
  const [marge, setMarge] = useState(question?.marge ? String(question.marge).replace('.', ',') : '')
  const [erreurLocale, setErreurLocale] = useState(null)
  const { envoyer, envoi, erreur } = useEnvoi()

  function changerType(nouveau) {
    // Réponse courte : les réponses sont les mots acceptés, tous corrects
    if (nouveau === 'REPONSE_COURTE' || nouveau === 'NUMERIQUE') setReponses([nouvelleReponse('', true)])
    else if (nouveau === 'SONDAGE') setReponses(reponses.length >= 2 && type !== 'VRAI_FAUX'
      ? reponses.map((x) => ({ ...x, estCorrecte: false })) : [nouvelleReponse(), nouvelleReponse(), nouvelleReponse()])
    else if (nouveau === 'TROUS') { /* les réponses viennent des crochets de l'énoncé */ }
    else if (nouveau === 'ORDRE') setReponses([nouvelleReponse('', true), nouvelleReponse('', true), nouvelleReponse('', true)])
    else if (nouveau === 'VRAI_FAUX') setReponses(VRAI_FAUX())
    else if (['VRAI_FAUX', 'REPONSE_COURTE', 'NUMERIQUE', 'ORDRE', 'TROUS', 'SONDAGE'].includes(type)) setReponses([nouvelleReponse(), nouvelleReponse(), nouvelleReponse()])
    else if (nouveau === 'QCM_UNIQUE') {
      // On ne garde que la première bonne réponse cochée
      let vue = false
      setReponses(reponses.map((r) => {
        const garder = r.estCorrecte && !vue
        if (r.estCorrecte) vue = true
        return { ...r, estCorrecte: garder }
      }))
    }
    setType(nouveau)
  }

  function modifierReponse(cle, modifs) {
    setReponses(reponses.map((r) => {
      if (r.cle === cle) return { ...r, ...modifs }
      // Une seule bonne réponse possible : cocher l'une décoche les autres
      if (modifs.estCorrecte && type !== 'QCM_MULTIPLE') return { ...r, estCorrecte: false }
      return r
    }))
  }

  function soumettre(e) {
    e.preventDefault()
    const bareme = type === 'SONDAGE' ? null : lirePoints(points)
    const probleme = verifier({ type, reponses, marge, enonce })
      ?? (type !== 'SONDAGE' && bareme === null ? t('Points : un nombre de 0 à 100, par quarts de point (1 ; 1,5 ; 2,25)') : null)
    setErreurLocale(probleme ? new Error(probleme) : null)
    if (probleme) return
    const corps = {
      type,
      enonce,
      extraitCode: extraitCode.trim() || null,
      image: image.trim() || null,
      explication: explication.trim() || null,
      temps: Number(temps),
      ...(bareme !== null ? { bareme } : {}),
      reponses: type === 'TROUS' ? [] : reponses.map(({ texte, estCorrecte, image: imageReponse }) => ({
        texte, estCorrecte: type === 'SONDAGE' ? false : estCorrecte, image: AVEC_IMAGES.includes(type) ? imageReponse : null,
      })),
      ...(type === 'NUMERIQUE' ? { marge: marge.trim() === '' ? 0 : marge } : {}),
    }
    envoyer(() => enregistrer(corps)).catch(() => {})
  }

  const multiple = type === 'QCM_MULTIPLE'
  const vraiFaux = type === 'VRAI_FAUX'
  const courte = type === 'REPONSE_COURTE'
  const minimum = courte ? 1 : 2
  const numerique = type === 'NUMERIQUE'
  const ordre = type === 'ORDRE'
  const trous = type === 'TROUS'
  const sondage = type === 'SONDAGE'
  function deplacer(i, vers) {
    if (vers < 0 || vers >= reponses.length) return
    const copie = [...reponses]
    const [element] = copie.splice(i, 1)
    copie.splice(vers, 0, element)
    setReponses(copie)
  }

  return (
    <form className="carte formulaire editeur-question" onSubmit={soumettre}>
      <h3>{question ? t('Modifier la question {ordre}', { ordre: question.ordre }) : t('Nouvelle question')}</h3>
      <MessageErreur erreur={erreurLocale ?? erreur} />

      <fieldset className="types">
        <legend>{t('Type')}</legend>
        {TYPES_QUESTION.map((ty) => (
          <label key={ty.valeur} className="option">
            <input type="radio" name="type" value={ty.valeur} checked={type === ty.valeur} onChange={() => changerType(ty.valeur)} />
            {ty.libelle}
          </label>
        ))}
      </fieldset>

      <ZoneTexte label={trous ? t('Texte, avec les mots à trouver entre crochets') : t('Énoncé')} required maxLength={1000}
        placeholder={trous ? t('HTTPS utilise le port [443] et HTTP le port [80].') : undefined}
        value={enonce} onChange={(e) => setEnonce(e.target.value)} />
      {!trous && (
        <p className="aide">{t('Formules mathématiques : écrivez-les entre deux $, par exemple $x^2 + 1$ ou $\\frac{a}{b}$ ; entre $$ … $$ pour une formule seule sur sa ligne. Elles marchent aussi dans les réponses et l’explication.')}</p>
      )}
      {!trous && /\$/.test(enonce) && (
        <div className="apercu-formule"><span className="etiquette-champ">{t('Aperçu')}</span><TexteMath as="p" dir="auto" texte={enonce} /></div>
      )}
      {trous && (
        <p className="aide">{t('Chaque mot entre crochets devient un trou (')}{compterTrous(enonce)}{' '}{t('pour l’instant, 6 au plus). Plusieurs réponses acceptées : séparez-les par une barre, ex. [Context|Contexte]. Majuscules, accents et ponctuation autour ne comptent pas.')}</p>
      )}

      {trous ? null : numerique ? (
        <fieldset className="liste-reponses reponse-numerique">
          <legend>{t('Réponse attendue')}</legend>
          <p className="aide">{t('L’élève tape un nombre (virgule ou point). Il est juste si l’écart avec la valeur attendue ne dépasse pas la marge. Marge 0 : la valeur exacte.')}</p>
          <div className="numerique-champs">
            <Champ label={t('Valeur attendue')} inputMode="decimal" required maxLength={30} placeholder={t('ex. 3,14')}
              value={reponses[0]?.texte ?? ''} onChange={(e) => setReponses([{ ...reponses[0], texte: e.target.value, estCorrecte: true }])} />
            <Champ label={t('Marge d’erreur (±)')} inputMode="decimal" maxLength={30} placeholder="0"
              value={marge} onChange={(e) => setMarge(e.target.value)} />
          </div>
        </fieldset>
      ) : (
      <fieldset className="liste-reponses">
        <legend>
          {sondage ? t('Choix proposés (aucun n’est « bon »)') : ordre ? t('Éléments, dans le bon ordre') : courte ? t('Réponses acceptées') : <>{t('Réponses —')}{' '}{multiple ? t('cochez toutes les bonnes') : t('cochez la bonne')}</>}
        </legend>
        {courte && (
          <p className="aide">{t('L’élève tape sa réponse. Elle est juste si elle correspond à l’une de celles-ci ; les majuscules, les accents et la ponctuation autour ne comptent pas. Ajoutez les variantes (ex. : Context, Contexte).')}</p>
        )}
        {ordre && (
          <p className="aide">{t('Écrivez les éléments dans le bon ordre, du premier au dernier. L’élève les reçoit mélangés et doit les remettre en place ; c’est juste seulement si tout l’ordre est bon.')}</p>
        )}
        {reponses.map((r, i) => (
          <div key={r.cle} className="ligne-reponse">
            {sondage ? <span className="lettre-mini">{'ABCDEF'[i]}</span> : ordre ? <span className="lettre-mini">{i + 1}</span> : courte ? <Icone nom="juste" taille={18} className="icone-juste" /> : (
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name="bonne"
                checked={r.estCorrecte}
                onChange={(e) => modifierReponse(r.cle, { estCorrecte: e.target.checked })}
                aria-label={t('Réponse {v1} correcte', { v1: i + 1 })}
              />
            )}
            <input
              type="text"
              dir="auto"
              value={r.texte}
              maxLength={courte ? 100 : 300}
              readOnly={vraiFaux}
              placeholder={sondage ? t('Choix {v1}', { v1: i + 1 }) : ordre ? t('Élément {v1}', { v1: i + 1 }) : courte ? t('Réponse acceptée {v1}', { v1: i + 1 }) : t('Réponse {v1}', { v1: i + 1 })}
              aria-label={t('Texte de la réponse {v1}', { v1: i + 1 })}
              onChange={(e) => modifierReponse(r.cle, { texte: e.target.value })}
            />
            {AVEC_IMAGES.includes(type) && (
              <ImageDeReponse numero={i + 1} image={r.image} changer={(url) => modifierReponse(r.cle, { image: url })} />
            )}
            {ordre && (
              <>
                <button type="button" className="bouton-icone" disabled={i === 0} aria-label={t('Monter l’élément {v1}', { v1: i + 1 })}
                  onClick={() => deplacer(i, i - 1)}><Icone nom="triMonte" taille={16} /></button>
                <button type="button" className="bouton-icone" disabled={i === reponses.length - 1} aria-label={t('Descendre l’élément {v1}', { v1: i + 1 })}
                  onClick={() => deplacer(i, i + 1)}><Icone nom="triDescend" taille={16} /></button>
              </>
            )}
            {!vraiFaux && reponses.length > minimum && (
              <button type="button" className="bouton-icone" aria-label={t('Retirer la réponse {v1}', { v1: i + 1 })}
                onClick={() => setReponses(reponses.filter((x) => x.cle !== r.cle))}><Icone nom="supprimer" taille={16} /></button>
            )}
          </div>
        ))}
        {!vraiFaux && reponses.length < 6 && (
          <button type="button" className="bouton bouton-secondaire" onClick={() => setReponses([...reponses, nouvelleReponse('', courte || ordre)])}>
            <Icone nom="plus" taille={16} /> {sondage ? t('Ajouter un choix') : ordre ? t('Ajouter un élément') : courte ? t('Ajouter une variante acceptée') : t('Ajouter une réponse')}
          </button>
        )}
      </fieldset>
      )}

      <details className="options" open={Boolean(extraitCode || image)}>
        <summary>{t('Code ou image (facultatif)')}</summary>
        <ZoneTexte label={t('Extrait de code')} maxLength={5000} className="zone-code" value={extraitCode} onChange={(e) => setExtraitCode(e.target.value)} />
        <ChoixImage image={image} changer={setImage} />
      </details>

      <div className="reglages-formulaire">
      <div className="champ champ-temps">
        <label htmlFor="temps-question">{t('Temps pour répondre')}</label>
        <select id="temps-question" value={String(temps)} onChange={(e) => setTemps(Number(e.target.value))} aria-describedby="temps-question-aide">
          {dureesAvec(temps).map((d) => <option key={d} value={d}>{formaterDuree(d)}</option>)}
        </select>
        <small id="temps-question-aide" className="aide">{t('De 5 secondes à 5 minutes.')}</small>
      </div>
      {type !== 'SONDAGE' && (
        <Champ label={t('Points')} type="text" inputMode="decimal" className="champ-points" value={points}
          aide={t('Pour la note : 1 par défaut, 1,5 ou 2 pour une question difficile.')} onChange={(e) => setPoints(e.target.value)} />
      )}
      </div>

      <ZoneTexte label={t('Explication (montrée après la réponse)')} maxLength={1000} value={explication} onChange={(e) => setExplication(e.target.value)} />

      <div className="actions-gauche">
        <button type="submit" className="bouton" disabled={envoi}>{envoi ? t('Enregistrement…') : t('Enregistrer la question')}</button>
        <button type="button" className="bouton bouton-secondaire" onClick={annuler}>{t('Annuler')}</button>
      </div>
    </form>
  )
}

// L'image de la question : envoyée depuis l'appareil (réduite avant l'envoi), ou une adresse https://
function ChoixImage({ image, changer }) {
  const id = useId()
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)
  const envoyee = image.startsWith('/api/v1/images/')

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
      <span className="etiquette-champ">{t('Image')}</span>
      {image && (
        <div className="apercu-image">
          <img src={image} alt={t('Aperçu de l’image de la question')} referrerPolicy="no-referrer" />
          <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => changer('')}>
            <Icone nom="supprimer" taille={14} />{' '}{t('Retirer l’image')}
          </button>
        </div>
      )}
      <MessageErreur erreur={erreur} />
      <label className="bouton bouton-secondaire bouton-petit bouton-fichier" htmlFor={id} aria-disabled={envoi}>
        <Icone nom="image" taille={16} /> {envoi ? t('Envoi…') : image ? t('Changer d’image') : t('Envoyer une image depuis l’appareil')}
      </label>
      <input id={id} className="visuellement-cache" type="file" accept="image/*" disabled={envoi} onChange={choisir} />
      {!envoyee && (
        <input type="url" placeholder={t('… ou une adresse https://')} maxLength={500} aria-label={t('Adresse de l’image (https)')}
          value={image} onChange={(e) => changer(e.target.value)} />
      )}
      <small className="aide">{t('Photo ou capture : elle est réduite avant l’envoi (1 Mo au plus). Les réponses restent au choix : une ou plusieurs bonnes.')}</small>
    </div>
  )
}

// L'image d'une réponse : envoyée depuis l'appareil seulement (réduite avant l'envoi), en petite vignette
function ImageDeReponse({ numero, image, changer }) {
  const id = useId()
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)
  async function choisir(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setEnvoi(true)
    setErreur(null)
    try {
      const { url } = await api.post('/createur/images', await preparerImage(fichier))
      changer(url)
    } catch (err) {
      setErreur(err.message)
    } finally {
      setEnvoi(false)
    }
  }
  return (
    <span className="image-de-reponse">
      {image ? (
        <>
          <img src={image} alt={t('Image de la réponse {numero}', { numero })} />
          <button type="button" className="bouton-icone" aria-label={t('Retirer l’image de la réponse {numero}', { numero })} onClick={() => changer(null)}>
            <Icone nom="supprimer" taille={14} />
          </button>
        </>
      ) : (
        <label htmlFor={id} className="bouton-icone" title={t('Ajouter une image à cette réponse')} aria-label={t('Ajouter une image à la réponse {numero}', { numero })}>
          {envoi ? '…' : <Icone nom="image" taille={16} />}
        </label>
      )}
      <input id={id} className="visuellement-cache" type="file" accept="image/*" disabled={envoi} onChange={choisir} />
      {erreur && <span role="alert" className="erreur-mini">{erreur}</span>}
    </span>
  )
}
