export function Pagination({ page, pages, changer }) {
  if (pages <= 1) return null
  return (
    <nav className="pagination" aria-label="Pages">
      <button type="button" className="bouton bouton-secondaire" disabled={page <= 1} onClick={() => changer(page - 1)}>
        ← Précédente
      </button>
      <span>Page {page} sur {pages}</span>
      <button type="button" className="bouton bouton-secondaire" disabled={page >= pages} onClick={() => changer(page + 1)}>
        Suivante →
      </button>
    </nav>
  )
}
