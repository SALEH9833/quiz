import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../api.js'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { analyser, MAX_QUESTIONS, telechargerModele } from '../../outils/importQuestions.js'
import { pluriel } from '../../outils/format.js'
import { formaterNombre } from '../../outils/nombre.js'
import { t } from '../../outils/langue.js'

const TYPES = { QCM_UNIQUE: t('QCM'), QCM_MULTIPLE: t('QCM multiple'), VRAI_FAUX: t('Vrai/Faux'), REPONSE_COURTE: t('Réponse courte'), NUMERIQUE: t('Numérique'), ORDRE: t('Ordre'), TROUS: t('Texte à trous'), SONDAGE: t('Sondage') }

// importer des questions depuis Excel, CSV ou JSON. On voit tout AVANT d'importer : les questions prêtes
// et les lignes à corriger (ignorées). Les questions s'ajoutent à la suite de celles du quiz.
export function ImportQuestions({ quizId, fermer, importe }) {
  const [fichier, setFichier] = useState(null)
  const [resultat, setResultat] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)

  async function choisir(e) {
    const f = e.target.files?.[0]
    setResultat(null)
    setErreur(null)
    setFichier(f ?? null)
    if (!f) return
    try {
      const r = await analyser(f)
      if (r.erreurEntete) setErreur(new Error(r.erreurEntete))
      else if (r.lignes.length === 0) setErreur(new Error(t('Aucune question trouvée dans le fichier')))
      else setResultat(r)
    } catch (err) {
      setErreur(new Error(err.message || t('Fichier illisible : enregistrez-le en .xlsx, .csv, .html, .json ou .xml (Moodle)')))
    }
  }

  const pretes = resultat?.lignes.filter((l) => l.question) ?? []
  const erreurs = resultat?.lignes.filter((l) => l.erreur) ?? []
  const trop = pretes.length > MAX_QUESTIONS

  async function importer() {
    setEnvoi(true)
    setErreur(null)
    try {
      const r = await api.post(`/createur/quiz/${quizId}/questions/import`, { questions: pretes.map((l) => l.question) })
      importe(r.importees)
    } catch (err) {
      setErreur(err)
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <section className="carte import-questions" aria-labelledby="titre-import">
      <div className="titre-actions">
        <h3 id="titre-import"><Icone nom="excel" taille={20} />{' '}{t('Importer des questions')}</h3>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={fermer}>{t('Fermer')}</button>
      </div>
      <p className="aide">
        {t('Une ligne par question :')}{' '}<strong>{t('Type')}</strong>{' '}{t('(QCM, QCM multiple, Vrai/Faux),')}{' '}<strong>{t('Question')}</strong>,
        {' '}<strong>{t('Réponse A')}</strong>{' '}{t('à')}{' '}<strong>{t('F')}</strong>, <strong>{t('Bonne(s) réponse(s)')}</strong>{' '}{t('(« B », « A,C » ou « Vrai »),')}
        {' '}<strong>{t('Explication')}</strong>, <strong>{t('Code')}</strong>, <strong>{t('Secondes')}</strong>{' '}{t('(30 s par défaut) et')}{' '}<strong>{t('Points')}</strong>{' '}{t('(1 par défaut, 1,5 accepté), facultatifs. Le type peut rester vide : il est deviné. Pour une')}{' '}<strong>{t('Réponse courte')}</strong>{t(', mettez les mots acceptés dans Réponse A, B… Pour un')}{' '}<strong>{t('Numérique')}</strong>{t(', la valeur dans Réponse A et l\'écart accepté dans')}{' '}<strong>{t('Marge')}</strong>{t('. Pour un')}{' '}<strong>{t('Ordre')}</strong>{t(', les éléments dans le bon ordre dans Réponse A, B, C… Pour un')}{' '}<strong>{t('Texte à trous')}</strong>{t(', les mots entre crochets dans la question. Pour un')}{' '}<strong>{t('Sondage')}</strong>{t(', les choix dans Réponse A, B…')}
        {' '}{t('Un fichier')}{' '}<strong>{t('JSON')}</strong>{' '}{t('exporté depuis un autre quiz s\'importe aussi, ainsi qu\'une page')}{' '}<strong>{t('HTML')}</strong>{' '}{t('contenant ce tableau (enregistrée depuis Word, Google Docs ou un site).')}
      </p>
      <p className="aide">
        <strong>{t('Depuis Moodle :')}</strong>{' '}{t('dans la banque de questions, Exporter, « Format Moodle XML », puis choisissez le fichier .xml ici.')}
        {' '}{t('Les choix multiples, vrai/faux, réponses courtes et numériques sont repris avec leurs points et leur feedback ; les autres types sont signalés.')}{' '}<a href="/exemples/exemple-moodle.xml" download>{t('Un exemple de fichier Moodle XML')}</a>.
      </p>
      <p className="aide">{t('Un exemple pour chaque type de question :')}{' '}<Link to="/createur/guide">{t('Guide du professeur')}</Link>.</p>
      <div className="import-boutons">
        <span>{t('Le modèle à remplir :')}</span>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => telechargerModele('xlsx')}>
          <Icone nom="excel" taille={16} />{' '}{t('Excel')}
        </button>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => telechargerModele('csv')}>
          <Icone nom="telecharger" taille={16} />{' '}{t('CSV')}
        </button>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => telechargerModele('html')}>
          <Icone nom="telecharger" taille={16} />{' '}{t('HTML')}
        </button>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => telechargerModele('json')}>
          <Icone nom="telecharger" taille={16} />{' '}{t('JSON')}
        </button>
      </div>

      <label className="zone-fichier">
        <Icone nom="telecharger" taille={22} />
        <span>{fichier ? fichier.name : t('Choisir un fichier .xlsx, .csv, .html, .json ou .xml (Moodle)')}</span>
        <input type="file" accept=".xlsx,.csv,.html,.htm,text/html,.json,application/json,.xml,text/xml,application/xml,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={choisir} />
      </label>

      <MessageErreur erreur={erreur} />

      {resultat && (
        <>
          <p className={erreurs.length ? 'alerte alerte-info' : 'alerte alerte-succes'} role="status">
            {pluriel(pretes.length, 'question prête', 'questions prêtes')}
            {erreurs.length > 0 && <> · {pluriel(erreurs.length, 'ligne à corriger', 'lignes à corriger')}{' '}{t('(ignorées)')}</>}
          </p>
          <div className="tableau-defilant">
            <table className="tableau-import">
              <thead><tr><th>{fichier && /\.(json|xml)$/i.test(fichier.name) ? t('N°') : t('Ligne')}</th><th>{t('Question')}</th><th>{t('Type')}</th><th>{t('Réponses')}</th></tr></thead>
              <tbody>
                {resultat.lignes.map((l) => (
                  <tr key={l.numero} className={l.erreur ? 'ligne-erreur' : undefined}>
                    <td>{l.numero}</td>
                    {l.erreur
                      ? <td colSpan={3}><Icone nom="alerte" taille={14} /> {l.erreur}</td>
                      : (
                        <>
                          <td>{l.question.enonce}</td>
                          <td>{TYPES[l.question.type]}</td>
                          <td>{l.question.reponses.map((r, i) => (
                            <span key={i} className={r.estCorrecte ? 'reponse-bonne' : 'reponse-autre'}>{l.question.type === 'ORDRE' ? `${i + 1}. ` : r.estCorrecte && '✓ '}{l.question.type === 'NUMERIQUE' ? formaterNombre(r.texte, l.question.marge) : r.texte}</span>
                          ))}</td>
                        </>
                      )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {trop && <p className="alerte alerte-erreur">{MAX_QUESTIONS}{' '}{t('questions au plus par import : coupez le fichier en plusieurs.')}</p>}
          <button type="button" className="bouton bouton-pilule bouton-citron" disabled={envoi || pretes.length === 0 || trop} onClick={importer}>
            {envoi ? t('Import…') : `Importer ${pluriel(pretes.length, 'question')}`}
          </button>
        </>
      )}
    </section>
  )
}
