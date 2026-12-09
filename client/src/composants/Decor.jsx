// L'univers du jeu : objets de plateau télé posés autour du contenu (purement décoratifs)

// Le gros bouton qu'on frappe pour répondre
export function Buzzer({ style }) {
  return (
    <svg className="decor" style={style} width="210" height="190" viewBox="0 0 210 190" aria-hidden="true">
      <ellipse cx="105" cy="160" rx="96" ry="26" fill="var(--accent)" />
      <path d="M9 128v32c0 14 43 26 96 26s96-12 96-26v-32" fill="var(--accent)" />
      <ellipse cx="105" cy="128" rx="96" ry="26" fill="#57402e" />
      <path d="M38 120c0-40 30-66 67-66s67 26 67 66c0 10-30 18-67 18s-67-8-67-18Z" fill="var(--citron)" />
      <ellipse cx="80" cy="82" rx="18" ry="10" fill="#fff" opacity=".55" transform="rotate(-25 80 82)" />
      <path d="M50 40l-12-16M105 30V8M160 40l12-16" stroke="var(--citron-fonce)" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}

// Le podium des trois meilleurs
export function Podium({ style }) {
  const marche = (x, h, numero, teinte) => (
    <g>
      <rect x={x} y={190 - h} width="70" height={h} rx="8" fill={teinte} />
      <text x={x + 35} y={190 - h + 38} textAnchor="middle" fontFamily="var(--police)" fontWeight="900" fontSize="32" fill="var(--accent-texte)">{numero}</text>
      <circle cx={x + 35} cy={190 - h - 26} r="18" fill={numero === 1 ? 'var(--citron)' : 'var(--surface)'} stroke="var(--accent)" strokeWidth="4" />
    </g>
  )
  return (
    <svg className="decor" style={style} width="230" height="200" viewBox="0 0 230 200" aria-hidden="true">
      {marche(4, 70, 2, '#6b4f3a')}
      {marche(80, 110, 1, 'var(--accent)')}
      {marche(156, 50, 3, '#8f7058')}
      <path d="M115 26l5 10 11 1.5-8 7.5 2 11-10-5.5-10 5.5 2-11-8-7.5 11-1.5z" fill="var(--citron)" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  )
}

// Une bulle de dialogue avec un point d'interrogation
export function BulleQuestion({ style, couleur = 'var(--surface)', texte = '?' }) {
  return (
    <svg className="decor" style={style} width="110" height="100" viewBox="0 0 110 100" aria-hidden="true">
      <path d="M14 8h82a10 10 0 0 1 10 10v46a10 10 0 0 1-10 10H48L26 94l4-20H14A10 10 0 0 1 4 64V18A10 10 0 0 1 14 8Z" style={{ fill: couleur }} stroke="var(--accent)" strokeWidth="4" strokeLinejoin="round" />
      <text x="55" y="58" textAnchor="middle" fontFamily="var(--police)" fontWeight="900" fontSize="44" fill="var(--accent)">{texte}</text>
    </svg>
  )
}

// L'ampoule de la bonne idée
export function Ampoule({ style }) {
  return (
    <svg className="decor" style={style} width="110" height="150" viewBox="0 0 110 150" aria-hidden="true">
      <path d="M55 12a40 40 0 0 0-24 72c6 5 9 11 9 18h30c0-7 3-13 9-18a40 40 0 0 0-24-72Z" fill="var(--citron)" stroke="var(--accent)" strokeWidth="5" />
      <path d="M44 66l11 14 11-14" fill="none" stroke="var(--citron-fonce)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="38" y="106" width="34" height="12" rx="4" fill="var(--accent)" />
      <rect x="42" y="122" width="26" height="10" rx="4" fill="var(--accent)" />
      <path d="M8 40H0M110 40h-8M18 8l6 6M92 8l-6 6" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

// Des confettis, pour fêter une bonne réponse
export function Confettis({ style }) {
  const pieces = [
    [10, 20, 'var(--citron)', 20], [60, 6, 'var(--brique)', -30], [120, 30, 'var(--accent)', 45],
    [170, 10, 'var(--citron)', -15], [30, 70, 'var(--accent)', 60], [95, 62, 'var(--citron)', 10],
    [150, 78, 'var(--brique)', -50], [205, 50, 'var(--accent)', 25],
  ]
  return (
    <svg className="decor decor-plat" style={style} width="230" height="100" viewBox="0 0 230 100" aria-hidden="true">
      {pieces.map(([x, y, c, r], i) => (
        <rect key={i} x={x} y={y} width="14" height="7" rx="2" style={{ fill: c }} transform={`rotate(${r} ${x + 7} ${y + 3})`} />
      ))}
    </svg>
  )
}

// Une médaille avec son ruban
export function Medaille({ style, numero = 1 }) {
  return (
    <svg className="decor" style={style} width="90" height="130" viewBox="0 0 90 130" aria-hidden="true">
      <path d="M22 0h18l12 44H34zM68 0H50L38 44h18z" fill="var(--brique)" />
      <circle cx="45" cy="84" r="38" fill="var(--citron)" stroke="var(--accent)" strokeWidth="5" />
      <circle cx="45" cy="84" r="26" fill="none" stroke="var(--citron-fonce)" strokeWidth="3" strokeDasharray="4 5" />
      <text x="45" y="98" textAnchor="middle" fontFamily="var(--police)" fontWeight="900" fontSize="38" fill="var(--accent)">{numero}</text>
    </svg>
  )
}
