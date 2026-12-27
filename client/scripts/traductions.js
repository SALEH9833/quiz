// Vérifie les traductions : chaque texte passé à t() (et chaque mot de pluriel()) doit avoir sa
// traduction anglaise et arabe. Usage : npm run traductions -w client  (--manquants pour les lister)
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { parse } from '@babel/parser'

const racine = new URL('../src/', import.meta.url).pathname
const fichiers = []
const parcourir = (d) => readdirSync(d).forEach((n) => {
  const c = join(d, n)
  if (statSync(c).isDirectory()) { if (n !== 'langues') parcourir(c) } else if (/\.(jsx?|mjs)$/.test(n)) fichiers.push(c)
})
parcourir(racine)

const textes = new Map()   // texte → premier fichier
const mots = new Set()
for (const f of fichiers) {
  const ast = parse(readFileSync(f, 'utf8'), { sourceType: 'module', plugins: ['jsx'] })
  const visiter = (n) => {
    if (!n || typeof n.type !== 'string') return
    if (n.type === 'CallExpression' && n.callee.type === 'Identifier') {
      const [a, b, c] = n.arguments
      if (n.callee.name === 't' && a?.type === 'StringLiteral' && !textes.has(a.value)) textes.set(a.value, f.replace(racine, ''))
      if ((n.callee.name === 'pluriel' || n.callee.name === 'forme') && b?.type === 'StringLiteral') mots.add(JSON.stringify([b.value, c?.type === 'StringLiteral' ? c.value : `${b.value}s`]))
    }
    for (const k in n) {
      if (k === 'loc') continue
      const v = n[k]
      if (Array.isArray(v)) v.forEach(visiter); else if (v && typeof v.type === 'string') visiter(v)
    }
  }
  visiter(ast.program)
}

const langues = { en: (await import('../src/langues/en.js')).default, ar: (await import('../src/langues/ar.js')).default }
let manque = 0
for (const [code, dico] of Object.entries(langues)) {
  const absents = [...textes.keys()].filter((x) => typeof dico[x] !== 'string')
  const motsAbsents = [...mots].map((m) => JSON.parse(m)).filter(([s]) => dico[s] === undefined)
  const inutiles = Object.keys(dico).filter((k) => !textes.has(k) && ![...mots].some((m) => JSON.parse(m)[0] === k))
  // Les {valeurs} doivent rester les mêmes dans la traduction
  const valeurs = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join()
  const casses = [...textes.keys()].filter((x) => typeof dico[x] === 'string' && valeurs(x) !== valeurs(dico[x]))
  console.log(`${code} : ${textes.size - absents.length} / ${textes.size} textes, ${mots.size - motsAbsents.length} / ${mots.size} mots de pluriel, ${inutiles.length} inutilisés, ${casses.length} avec des {valeurs} différentes`)
  if (process.argv.includes('--manquants')) {
    absents.forEach((x) => console.log(`  ${JSON.stringify(x)}  (${textes.get(x)})`))
    motsAbsents.forEach(([s, p]) => console.log(`  mot : ${JSON.stringify(s)} / ${JSON.stringify(p)}`))
    inutiles.forEach((x) => console.log(`  inutilisé : ${JSON.stringify(x)}`))
  }
  casses.forEach((x) => console.log(`  {valeurs} : ${JSON.stringify(x)}`))
  manque += casses.length + absents.length + motsAbsents.length
}
if (manque) console.log('Des traductions manquent : npm run traductions -w client -- --manquants pour les voir.')
process.exitCode = manque ? 1 : 0
