import { Icone } from './Icone.jsx'

// Les outils communs des listes de l'espace : un champ de recherche et un choix en segments

export function ChampRecherche({ valeur, changer, placeholder, maxLength = 100 }) {
  return (
    <label className="champ-recherche">
      <Icone nom="recherche" taille={18} />
      <input type="search" placeholder={placeholder} aria-label={placeholder} maxLength={maxLength}
        value={valeur} onChange={(e) => changer(e.target.value)} />
    </label>
  )
}

export function Segments({ options, valeur, changer, libelle }) {
  return (
    <div className="segments" role="group" aria-label={libelle}>
      {options.map((o) => (
        <button key={o.valeur} type="button" aria-pressed={valeur === o.valeur} className={valeur === o.valeur ? 'actif' : ''}
          onClick={() => changer(o.valeur)}>
          {o.libelle}{o.nombre !== undefined && <span className="segments-nombre">{o.nombre}</span>}
        </button>
      ))}
    </div>
  )
}
