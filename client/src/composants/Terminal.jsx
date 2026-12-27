import { useRef, useState } from 'react'
import { executer } from '../outils/bacASable.js'
import { lireTerminal } from '../outils/terminal.js'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

// Comparer sans tenir compte des espaces en fin de ligne ni des lignes vides au début ou à la fin
const normaliser = (tx) => String(tx ?? '').replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').trim()

export function Terminal({ langage, texte }) {
  const depart = lireTerminal(langage, texte)
  const [code, setCode] = useState(depart.code)
  const [etat, setEtat] = useState({ enCours: false, message: null, resultat: null })
  const [apercu, setApercu] = useState(depart.moteur === 'html' ? depart.code : null)
  const zone = useRef(null)
  const lignes = Math.min(Math.max(code.split('\n').length + 1, 4), 22)

  async function lancer() {
    if (depart.moteur === 'html') { setApercu(code); return }
    setEtat({ enCours: true, message: null, resultat: null })
    const resultat = await executer({ langage: depart.moteur, code, base: depart.base, etat: (message) => setEtat((e) => ({ ...e, message })) })
    setEtat({ enCours: false, message: null, resultat })
  }

  // Tab écrit deux espaces (au lieu de quitter le champ) ; Ctrl+Entrée exécute
  function touche(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); lancer(); return }
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      const { selectionStart: debut, selectionEnd: fin } = e.target
      const nouveau = `${code.slice(0, debut)}  ${code.slice(fin)}`
      setCode(nouveau)
      requestAnimationFrame(() => { zone.current.selectionStart = zone.current.selectionEnd = debut + 2 })
    }
  }

  const r = etat.resultat
  const juste = r && !r.erreur && depart.attendu && normaliser(r.sortie) === normaliser(depart.attendu)

  return (
    <section className={`terminal terminal-${depart.moteur}`} aria-label={`Terminal ${depart.nom}`}>
      <header className="terminal-entete">
        <span className="terminal-points" aria-hidden="true"><i /><i /><i /></span>
        <strong>{depart.nom}</strong>
        <span className="terminal-aide">{t('Ctrl + Entrée pour exécuter')}</span>
      </header>
      <textarea ref={zone} className="terminal-code" dir="ltr" spellCheck={false} autoCapitalize="off" autoCorrect="off"
        rows={lignes} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={touche}
        aria-label={t('Code {nom} à modifier', { nom: depart.nom })} />
      <div className="terminal-actions">
        <button type="button" className="bouton bouton-pilule bouton-citron bouton-petit" onClick={lancer} disabled={etat.enCours}>
          <Icone nom="jouer" taille={14} /> {etat.enCours ? t('Exécution…') : depart.moteur === 'html' ? t('Afficher') : t('Exécuter')}
        </button>
        <button type="button" className="bouton bouton-pilule bouton-secondaire bouton-petit" disabled={code === depart.code}
          onClick={() => { setCode(depart.code); setEtat({ enCours: false, message: null, resultat: null }); if (depart.moteur === 'html') setApercu(depart.code) }}>
          <Icone nom="rejouer" taille={14} />{' '}{t('Recommencer')}
        </button>
      </div>
      {depart.moteur === 'html' && apercu !== null && (
        // Aperçu sans aucun script (sandbox vide) : du HTML et du CSS seulement
        <iframe className="terminal-apercu" title={t('Aperçu de la page')} sandbox="" srcDoc={apercu} />
      )}
      {etat.message && <p className="terminal-sortie terminal-attente" role="status">{etat.message}</p>}
      {r && (
        <div className="terminal-resultat" role="status" aria-live="polite">
          {r.tableaux?.length ? r.tableaux.map((tx, i) => (
            <div key={i} className="terminal-tableau">
              <table>
                <thead><tr>{tx.colonnes.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{tx.lignes.map((l, j) => <tr key={j}>{l.map((v, k) => <td key={k}>{String(v)}</td>)}</tr>)}</tbody>
              </table>
              {tx.coupe && <p className="aide">{t('Seules les 200 premières lignes sont affichées.')}</p>}
            </div>
          )) : r.sortie && <pre className="terminal-sortie">{r.sortie}</pre>}
          {!r.sortie && !r.erreur && !r.tableaux?.length && <pre className="terminal-sortie terminal-vide">(rien n’a été affiché)</pre>}
          {r.erreur && <pre className="terminal-sortie terminal-erreur">{r.erreur}</pre>}
          {depart.attendu && !r.erreur && (juste
            ? <p className="terminal-verdict juste"><Icone nom="juste" taille={16} />{' '}{t('Bravo, c’est le résultat attendu.')}</p>
            : <details className="terminal-verdict pas-encore"><summary><Icone nom="faux" taille={16} />{' '}{t('Pas encore le résultat attendu')}</summary><pre>{depart.attendu}</pre></details>)}
        </div>
      )}
    </section>
  )
}
