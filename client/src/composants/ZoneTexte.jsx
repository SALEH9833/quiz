import { useId } from 'react'

// Comme <Champ>, mais sur plusieurs lignes
export function ZoneTexte({ label, aide, ...props }) {
  const id = useId()
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={3} dir="auto" aria-describedby={aide ? `${id}-aide` : undefined} {...props} />
      {aide && <small id={`${id}-aide`} className="aide">{aide}</small>}
    </div>
  )
}
