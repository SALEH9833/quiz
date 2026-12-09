export function Chargement({ texte = 'Chargement…' }) {
  return (
    <p className="chargement" role="status">
      <span className="roue" aria-hidden="true" /> {texte}
    </p>
  )
}
