import { TROU } from '../outils/trous.js'
import { t } from '../outils/langue.js'

// Texte à trous : l'énoncé avec un champ à la place de chaque ___ ; Entrée passe au trou suivant,
// puis envoie au dernier. mots : un texte par trou.
export function SaisieTrous({ enonce, mots, changer, bloque, valider }) {
  const morceaux = String(enonce).split(TROU)
  const nombre = morceaux.length - 1
  const complet = mots.length === nombre && mots.every((m) => m.trim())

  function modifier(i, valeur) {
    const copie = Array.from({ length: nombre }, (_, k) => mots[k] ?? '')
    copie[i] = valeur
    changer(copie)
  }

  return (
    <form className="saisie-trous" onSubmit={(e) => { e.preventDefault(); if (complet) valider() }}>
      <p className="trous-texte" dir="auto">
        {morceaux.map((morceau, i) => (
          <span key={i}>
            {morceau}
            {i < nombre && (
              <input className="trou" type="text" dir="auto" value={mots[i] ?? ''} maxLength={100} autoFocus={i === 0} autoComplete="off"
                autoCapitalize="off" autoCorrect="off" spellCheck={false} disabled={bloque} aria-label={t('Trou {v1} sur {nombre}', { v1: i + 1, nombre })}
                size={Math.max(6, (mots[i] ?? '').length + 1)}
                onChange={(e) => modifier(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || i === nombre - 1) return
                  e.preventDefault()
                  e.currentTarget.form.querySelectorAll('input.trou')[i + 1]?.focus()
                }} />
            )}
          </span>
        ))}
      </p>
      <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={bloque || !complet}>{t('Valider')}</button>
    </form>
  )
}
