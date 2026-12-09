import { Personnage } from './Personnage.jsx'

// Le numéro de rang, en pastille (citron pour le premier)
export function Rang({ n }) {
  return <span className={`rang rang-${n <= 3 ? n : 'autre'}`}>{n}</span>
}

// Les trois premiers sur des marches : 2, 1, 3
export function PodiumJoueurs({ lignes, unite }) {
  const [premier, deuxieme, troisieme] = lignes
  const marche = (l, place) => l && (
    <div className={`marche marche-${place}`}>
      {l.graine === undefined
        ? <span className="marche-avatar">{l.pseudo[0].toUpperCase()}</span>
        : <span className="marche-perso"><Personnage graine={l.graine} taille={place === 1 ? 92 : 74} nom={l.pseudo} /></span>}
      <strong className="marche-pseudo">{l.pseudo}</strong>
      <span className="marche-score">{l.score} <small>{unite}</small></span>
      <div className="marche-socle">{place}</div>
    </div>
  )
  return (
    <div className="podium-joueurs">
      {marche(deuxieme, 2)}
      {marche(premier, 1)}
      {marche(troisieme, 3)}
    </div>
  )
}
