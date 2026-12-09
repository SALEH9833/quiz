import { STATUTS } from '../outils/statuts.js'

export function BadgeStatut({ statut, libelle }) {
  const s = STATUTS[statut] ?? { libelle: statut, classe: '' }
  return <span className={`badge ${s.classe}`}>{libelle ?? s.libelle}</span>
}
