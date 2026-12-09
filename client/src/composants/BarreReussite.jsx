// Une petite barre : bonnes réponses sur total
export function BarreReussite({ bonnes, total }) {
  const taux = total ? Math.round((bonnes / total) * 100) : 0
  return (
    <span className="reussite" title={`${taux} %`}>
      <span className="reussite-barre"><span style={{ width: `${taux}%` }} className={taux < 40 ? 'faible' : ''} /></span>
      {bonnes}/{total}
    </span>
  )
}
