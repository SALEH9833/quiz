// L'en-tête d'une page de l'espace : grand titre, une phrase de résumé, et les actions à droite
export function EnTetePage({ titre, resume, children, surTitre }) {
  return (
    <header className="entete-page">
      <div>
        {surTitre && <p className="sur-titre">{surTitre}</p>}
        <h1>{titre}</h1>
        {resume && <p className="resume">{resume}</p>}
      </div>
      {children && <div className="entete-page-actions">{children}</div>}
    </header>
  )
}
