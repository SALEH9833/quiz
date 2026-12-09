import { STATUTS } from '../outils/statuts.js'

export function BadgeStatut({ statut }) {
  const s = STATUTS[statut] ?? { libelle: statut, classe: '' }
  return <span className={`badge ${s.classe}`}>{s.libelle}</span>
}
