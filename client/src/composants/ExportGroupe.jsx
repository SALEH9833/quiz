import { useState } from 'react'
import { useApi } from '../hooks/useApi.js'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'
import { exporterCsv, exporterExcel, exporterPdf } from '../outils/export.js'
import { pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'

// Exporter d'un coup toutes les parties d'une catégorie (ou de toutes) :
// une ligne par partie, triées par catégorie, puis quiz, puis meilleur score (ordre donné par le serveur).
// chemin : l'URL de l'API, qui décide déjà de ce qu'on a le droit de voir (ses quiz pour un créateur)
export function ExportGroupe({ chemin, nom, description }) {
  const { donnees, erreur, chargement } = useApi(chemin)
  const [enCours, setEnCours] = useState('')
  const [echec, setEchec] = useState(null)
  const parties = donnees?.parties ?? []

  async function exporter(format) {
    setEchec(null)
    setEnCours(format)
    const options = { groupe: true }
    try {
      if (format === 'csv') exporterCsv(parties, nom, options)
      if (format === 'excel') await exporterExcel(parties, nom, options)
      if (format === 'pdf') await exporterPdf(parties, nom, 'catégorie, quiz puis score', options)
    } catch {
      setEchec(new Error(t('L’export a échoué. Réessayez.')))
    } finally {
      setEnCours('')
    }
  }

  const bloque = chargement || !!enCours || parties.length === 0
  return (
    <div className="carte carte-export">
      <span className="icone-tuile"><Icone nom="telecharger" /></span>
      <div className="carte-export-texte">
        <strong>{t('Exporter :')}{' '}{nom}</strong>
        <span>{chargement ? t('Calcul…') : `${pluriel(parties.length, 'partie')} · ${description}`}</span>
      </div>
      <div className="exports">
        <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={bloque} onClick={() => exporter('csv')}>
          <Icone nom="telecharger" taille={16} />{' '}{t('CSV')}
        </button>
        <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={bloque} onClick={() => exporter('excel')}>
          <Icone nom="excel" taille={16} /> {enCours === 'excel' ? '…' : t('Excel')}
        </button>
        <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={bloque} onClick={() => exporter('pdf')}>
          <Icone nom="pdf" taille={16} /> {enCours === 'pdf' ? '…' : t('PDF')}
        </button>
      </div>
      <MessageErreur erreur={erreur ?? echec} />
    </div>
  )
}
