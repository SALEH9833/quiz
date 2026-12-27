import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

export function Pagination({ page, pages, changer }) {
  if (pages <= 1) return null
  return (
    <nav className="pagination" aria-label={t('Pages')}>
      <button type="button" className="bouton bouton-secondaire" disabled={page <= 1} onClick={() => changer(page - 1)}>
        <Icone nom="retour" taille={16} />{' '}{t('Précédente')}
      </button>
      <span>{t('Page')}{' '}{page}{' '}{t('sur')}{' '}{pages}</span>
      <button type="button" className="bouton bouton-secondaire" disabled={page >= pages} onClick={() => changer(page + 1)}>
        {t('Suivante')}{' '}<Icone nom="fleche" taille={16} />
      </button>
    </nav>
  )
}
