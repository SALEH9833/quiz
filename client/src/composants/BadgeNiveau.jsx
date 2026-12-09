import { libelleNiveau } from '../outils/format.js'

export function BadgeNiveau({ niveau }) {
  return <span className={`badge badge-${niveau.toLowerCase()}`}>{libelleNiveau(niveau)}</span>
}
