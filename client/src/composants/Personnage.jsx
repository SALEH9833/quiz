import { SYMBOLES_REACTION, traits } from '../outils/personnages.js'
import { t } from '../outils/langue.js'

const TRAIT = { stroke: 'var(--accent)', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' }

// Un petit personnage dessiné en SVG à partir d'un nombre : couleur, forme, yeux, bouche et accessoire
export function Personnage({ graine, taille = 56, reaction, cleReaction, nom }) {
  const tx = traits(graine)
  return (
    <span className="personnage" style={{ width: taille, height: taille }}>
      <svg viewBox="0 0 100 100" width={taille} height={taille} role="img" aria-label={nom ? t('Personnage de {nom}', { nom }) : t('Personnage')}>
        <Corps forme={tx.corps} couleur={tx.couleur} antennes={tx.accessoire === 0 || tx.accessoire === 3} />
        <circle cx="31" cy="62" r="4.5" fill="#f28fb5" opacity="0.6" />
        <circle cx="69" cy="62" r="4.5" fill="#f28fb5" opacity="0.6" />
        <Yeux type={tx.yeux} />
        <Bouche type={tx.bouche} />
        <Accessoire type={tx.accessoire} />
      </svg>
      {reaction && SYMBOLES_REACTION[reaction] && (
        <span key={cleReaction ?? reaction} className="bulle-reaction" aria-label={t('réagit : {reaction}', { reaction })}>{SYMBOLES_REACTION[reaction]}</span>
      )}
    </span>
  )
}

function Corps({ forme, couleur, antennes }) {
  return (
    <g>
      {forme === 0 && <>
        <circle cx="27" cy="33" r="9" fill={couleur} {...TRAIT} />
        <circle cx="73" cy="33" r="9" fill={couleur} {...TRAIT} />
      </>}
      {forme === 2 && antennes && <>
        <path d="M38 28 L31 12" {...TRAIT} fill="none" /><circle cx="31" cy="11" r="4" fill={couleur} {...TRAIT} />
        <path d="M62 28 L69 12" {...TRAIT} fill="none" /><circle cx="69" cy="11" r="4" fill={couleur} {...TRAIT} />
      </>}
      <ellipse cx="38" cy="90" rx="9" ry="5" fill={couleur} {...TRAIT} />
      <ellipse cx="62" cy="90" rx="9" ry="5" fill={couleur} {...TRAIT} />
      {forme === 0 && <ellipse cx="50" cy="58" rx="32" ry="30" fill={couleur} {...TRAIT} />}
      {forme === 1 && <path d="M50 22 C74 22 84 40 84 60 C84 80 70 89 50 89 C30 89 16 80 16 60 C16 40 26 22 50 22 Z" fill={couleur} {...TRAIT} />}
      {forme === 2 && <rect x="18" y="27" width="64" height="61" rx="20" fill={couleur} {...TRAIT} />}
      <ellipse cx="50" cy="76" rx="15" ry="8" fill="#fff" opacity="0.3" />
    </g>
  )
}

function Yeux({ type }) {
  if (type === 0) return <><circle cx="40" cy="51" r="4.5" fill="var(--accent)" /><circle cx="60" cy="51" r="4.5" fill="var(--accent)" /></>
  if (type === 1) return <>
    <circle cx="39" cy="49" r="8" fill="#fff" {...TRAIT} /><circle cx="41" cy="51" r="3.5" fill="var(--accent)" />
    <circle cx="61" cy="49" r="8" fill="#fff" {...TRAIT} /><circle cx="63" cy="51" r="3.5" fill="var(--accent)" />
  </>
  if (type === 2) return <><path d="M33 52 q6 -7 12 0" fill="none" {...TRAIT} /><path d="M55 52 q6 -7 12 0" fill="none" {...TRAIT} /></>
  return <><circle cx="50" cy="48" r="11" fill="#fff" {...TRAIT} /><circle cx="52" cy="50" r="5" fill="var(--accent)" /><circle cx="54" cy="47" r="1.6" fill="#fff" /></>
}

function Bouche({ type }) {
  if (type === 0) return <path d="M42 64 q8 8 16 0" fill="none" {...TRAIT} />
  if (type === 1) return <>
    <path d="M41 63 h18 q0 11 -9 11 q-9 0 -9 -11 z" fill="var(--accent)" {...TRAIT} />
    <ellipse cx="50" cy="70.5" rx="4.5" ry="2.6" fill="#e07a4f" />
  </>
  return <path d="M42 67 q9 5 16 -3" fill="none" {...TRAIT} />
}

function Accessoire({ type }) {
  switch (type) {
    case 1: return <g>   {/* chapeau de fête */}
      <path d="M50 3 L38 27 L62 27 Z" fill="#a78bfa" {...TRAIT} />
      <path d="M44 15 L56 15 M41 21 L59 21" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="4" r="4.5" fill="#f6c945" {...TRAIT} />
    </g>
    case 2: return <path d="M34 28 L36 11 L43 19 L50 7 L57 19 L64 11 L66 28 Z" fill="#f6c945" {...TRAIT} />   // couronne
    case 3: return <g>   {/* lunettes de soleil */}
      <rect x="28" y="44" width="19" height="12" rx="5" fill="var(--accent)" />
      <rect x="53" y="44" width="19" height="12" rx="5" fill="var(--accent)" />
      <path d="M47 48 h6 M28 47 l-6 -3 M72 47 l6 -3" {...TRAIT} />
      <path d="M32 47 l5 0" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </g>
    case 4: return <g>   {/* casque audio */}
      <path d="M19 52 C19 12 81 12 81 52" fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" />
      <rect x="11" y="44" width="12" height="20" rx="5" fill="#e07a4f" {...TRAIT} />
      <rect x="77" y="44" width="12" height="20" rx="5" fill="#e07a4f" {...TRAIT} />
    </g>
    case 5: return <g>   {/* nœud */}
      <path d="M70 26 L58 18 L58 34 Z M70 26 L82 18 L82 34 Z" fill="#f28fb5" {...TRAIT} />
      <circle cx="70" cy="26" r="4.5" fill="#f28fb5" {...TRAIT} />
    </g>
    default: return null
  }
}
