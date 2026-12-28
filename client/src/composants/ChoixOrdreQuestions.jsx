import { ORDRES_QUESTIONS } from '../outils/deroule.js'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

// Chacun à son rythme (et devoir) : l'ordre des questions, celui du quiz ou mélangé pour chaque élève
export function ChoixOrdreQuestions({ valeur, changer, desactive = false }) {
  return (
    <div className="choix-chrono choix-ordre-questions">
      <label>
        <Icone nom="melange" taille={16} />
        <span>{t('Ordre des questions')}</span>
        <select value={valeur ? 'oui' : 'non'} disabled={desactive} onChange={(e) => changer(e.target.value === 'oui')}>
          {ORDRES_QUESTIONS.map((o) => <option key={String(o.valeur)} value={o.valeur ? 'oui' : 'non'}>{o.libelle}</option>)}
        </select>
      </label>
      <small className="aide">{valeur
        ? t('Deux voisins n’ont pas la même question au même moment.')
        : t('Tous les élèves voient les questions dans l’ordre où vous les avez rangées.')}</small>
    </div>
  )
}
