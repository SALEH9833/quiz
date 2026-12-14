import { useId } from 'react'

// Un champ de formulaire avec son étiquette et, si besoin, une aide sous le champ
export function Champ({ label, aide, ...props }) {
  const id = useId()
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      <input id={id} dir="auto" aria-describedby={aide ? `${id}-aide` : undefined} {...props} />
      {aide && <small id={`${id}-aide`} className="aide">{aide}</small>}
    </div>
  )
}
