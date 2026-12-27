import { useCallback, useMemo, useState } from 'react'
import { ContexteTests, testsDuTexte } from '../outils/questionCours.js'
import { lireBlocs } from '../outils/texteCours.js'
import { Link, useParams, useSearchParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useEnvoi } from '../hooks/useEnvoi.js'
import { useTitre } from '../hooks/useTitre.js'
import { Avatar } from '../composants/Avatar.jsx'
import { BadgeNiveau } from '../composants/BadgeNiveau.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { ContenuCours } from '../composants/ContenuCours.jsx'
import { Icone } from '../composants/Icone.jsx'
import { LienRetour } from '../composants/LienRetour.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { sommaire } from '../outils/texteCours.js'
import { NIVEAUX, formaterDateCourte, pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'
import { nomCategorie } from '../outils/categories.js'

// Un cours : son contenu, son sommaire, son professeur, et les quiz pour s'entraîner.
// Un cours en chapitres : l'introduction et le parcours (du plus facile au plus difficile), puis un
// chapitre à la fois (?chapitre=2), avec son mini-quiz et « chapitre suivant ».
export function CoursDetail() {
  const { id } = useParams()
  const [url, setUrl] = useSearchParams()
  const page = useApi(`/cours/${id}`)
  const [lus, marquerLu] = useChapitresLus(id)
  const [reussis, marquerReussi] = useListeLocale(`cours-tests-${id}`)
  const tests = useMemo(() => ({ reussis, marquer: marquerReussi }), [reussis, marquerReussi])
  const action = useEnvoi()
  useTitre(page.donnees?.titre ?? 'Cours')
  if (page.chargement && !page.donnees) return <Chargement />
  if (page.erreur) return <><LienRetour to="/cours">{t('Cours')}</LienRetour><MessageErreur erreur={page.erreur} reessayer={page.recharger} /></>
  const c = page.donnees
  if (!c) return null
  const chapitres = c.chapitres ?? []
  const numero = Number(url.get('chapitre')) || 0
  const chapitre = chapitres[numero - 1] ?? null
  const parties = sommaire(chapitre ? chapitre.contenu : c.contenu)
  const aller = (n) => { setUrl(n ? { chapitre: String(n) } : {}); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const masquer = () => {
    if (!c.masque && !window.confirm(t('Masquer ce cours pour tout le monde ?'))) return
    action.envoyer(() => api.patch(`/admin/cours/${c.id}`, { masque: !c.masque })).then(page.recharger).catch(() => {})
  }

  // Les tests de chaque chapitre, pour la progression « 2 / 3 tests réussis »
  const testsParChapitre = Object.fromEntries((page.donnees?.chapitres ?? []).map((ch) => [ch.id, testsDuTexte(ch.contenu, lireBlocs)]))
  const bilanTests = (chId) => ({ total: testsParChapitre[chId]?.length ?? 0, faits: (testsParChapitre[chId] ?? []).filter((k) => reussis.includes(k)).length })

  return (
    <ContexteTests.Provider value={tests}>
    <article className="page-un-cours">
      <LienRetour to="/cours">{t('Cours')}</LienRetour>
      {(!c.publie || c.masque) && (
        <p className="alerte alerte-info" role="status">
          {c.masque ? t('Ce cours est masqué par l’administration : personne d’autre ne le voit.') : t('Brouillon : vous seul voyez ce cours. Publiez-le depuis « Mes cours ».')}
        </p>
      )}
      <header className="entete-cours">
        {c.image && <img src={c.image} alt="" className="entete-cours-image" />}
        <div>
          <p className="sur-titre">
            {c.domaine && <><Link to={`/cours?domaine=${c.categorieId}`}>{nomCategorie(c.domaine)}</Link> · </>}
            <Link to={`/cours?module=${encodeURIComponent(c.module)}`}>{c.module}</Link>
          </p>
          <h1 className="titre-geant titre-moyen" dir="auto">{c.titre}</h1>
          {c.resume && <p className="introduction" dir="auto">{c.resume}</p>}
          <div className="entete-cours-meta">
            <Link to={`/prof/${c.professeur}`} className="auteur-cours">
              <Avatar utilisateur={{ pseudo: c.professeur, avatar: c.avatarProfesseur }} />
              <span><strong>{c.professeur}</strong>{c.matiereProfesseur && <small> · {c.matiereProfesseur}</small>}</span>
            </Link>
            <BadgeNiveau niveau={c.niveau} />
            {chapitres.length > 0 && <small className="meta">{pluriel(chapitres.length, 'chapitre')}</small>}
            {c.publieLe && <small className="meta">{t('Publié le')}{' '}{formaterDateCourte(c.publieLe)}</small>}
          </div>
          <div className="entete-cours-actions">
            {c.auteur && <Link to={`/createur/cours/${c.id}`} className="bouton bouton-pilule bouton-secondaire bouton-petit"><Icone nom="modifier" taille={15} />{' '}{t('Modifier')}</Link>}
            {c.moderation && (
              <button type="button" className="bouton bouton-pilule bouton-danger bouton-petit" disabled={action.envoi} onClick={masquer}>
                <Icone nom={c.masque ? 'surveille' : 'masque'} taille={15} /> {c.masque ? t('Remettre en ligne') : t('Masquer (administration)')}
              </button>
            )}
          </div>
          <MessageErreur erreur={action.erreur} />
        </div>
      </header>

      <div className="cours-grille">
        <div className="feuille cours-texte">
          {chapitre ? (
            <Chapitre chapitre={chapitre} numero={numero} total={chapitres.length} aller={aller} bilan={bilanTests(chapitre.id)}
              lu={lus.includes(chapitre.id)} marquerLu={() => marquerLu(chapitre.id)} />
          ) : (
            <>
              {c.contenu && <ContenuCours texte={c.contenu} />}
              {chapitres.length > 0 && <Parcours chapitres={chapitres} lus={lus} aller={aller} bilanTests={bilanTests} />}
            </>
          )}
        </div>
        <aside className="cours-cote">
          {chapitres.length > 0 && (
            <nav className="carte sommaire-cours sommaire-chapitres" aria-label={t('Chapitres du cours')}>
              <h2>{t('Chapitres')}</h2>
              <p className="meta"><bdi dir="ltr">{lus.filter((x) => chapitres.some((ch) => ch.id === x)).length} / {chapitres.length}</bdi>{' '}{t('terminés')}</p>
              <ol>
                <li><button type="button" className={`bouton-lien${!chapitre ? ' actif' : ''}`} onClick={() => aller(0)}>{t('Introduction')}</button></li>
                {chapitres.map((ch, i) => (
                  <li key={ch.id}>
                    <button type="button" className={`bouton-lien${chapitre?.id === ch.id ? ' actif' : ''}`} onClick={() => aller(i + 1)} aria-current={chapitre?.id === ch.id ? 'page' : undefined}>
                      {lus.includes(ch.id) && <Icone nom="juste" taille={14} />} {i + 1}. {ch.titre}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {parties.length > 1 && (
            <nav className="carte sommaire-cours" aria-label={chapitre ? t('Dans ce chapitre') : t('Sommaire du cours')}>
              <h2>{chapitre ? t('Dans ce chapitre') : t('Sommaire')}</h2>
              <ol>{parties.map((p) => <li key={p.id}><a href={`#${p.id}`}>{p.texte}</a></li>)}</ol>
            </nav>
          )}
          {c.quiz.length > 0 && (
            <section className="carte quiz-cours" aria-labelledby="titre-entrainement">
              <h2 id="titre-entrainement">{t('S’entraîner')}</h2>
              <ul>
                {c.quiz.map((q) => (
                  <li key={q.id}>
                    <Link to={`/quiz/${q.id}`} dir="auto">{q.titre}</Link>
                    <small className="meta">{pluriel(q.nombreQuestions, 'question')}</small>
                    <Link to={`/jouer/${q.id}`} className="bouton bouton-pilule bouton-citron bouton-petit">{t('Jouer')}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </article>
    </ContexteTests.Provider>
  )
}

// Les chapitres terminés, gardés dans ce navigateur (une aide pour reprendre où on en était)
function useChapitresLus(coursId) {
  return useListeLocale(`cours-lus-${coursId}`)
}

// Une liste gardée dans ce navigateur (chapitres terminés, tests réussis) : une aide, pas une note
function useListeLocale(cle) {
  const [liste, setListe] = useState(() => {
    try { return JSON.parse(localStorage.getItem(cle)) ?? [] } catch { return [] }
  })
  const ajouter = useCallback((valeur) => setListe((avant) => {
    if (avant.includes(valeur)) return avant
    const suivant = [...avant, valeur]
    try { localStorage.setItem(cle, JSON.stringify(suivant)) } catch { /* stockage indisponible : tant pis */ }
    return suivant
  }), [cle])
  return [liste, ajouter]
}

// Le parcours : les chapitres rangés par niveau, du plus facile au plus difficile
function Parcours({ chapitres, lus, aller, bilanTests }) {
  const suivant = chapitres.findIndex((ch) => !lus.includes(ch.id))
  return (
    <section className="parcours-cours" aria-labelledby="titre-parcours">
      <div className="parcours-entete">
        <h2 id="titre-parcours">{t('Le parcours')}</h2>
        <button type="button" className="bouton bouton-pilule bouton-citron" onClick={() => aller(suivant >= 0 ? suivant + 1 : 1)}>
          {suivant <= 0 ? (suivant === 0 ? t('Commencer le cours') : t('Revoir le cours')) : t('Reprendre au chapitre {v1}', { v1: suivant + 1 })} <Icone nom="fleche" taille={16} />
        </button>
      </div>
      {NIVEAUX.map((n) => {
        const liste = chapitres.map((ch, i) => ({ ...ch, i })).filter((ch) => ch.niveau === n.valeur)
        if (!liste.length) return null
        return (
          <div key={n.valeur} className="parcours-niveau">
            <h3><BadgeNiveau niveau={n.valeur} /> {pluriel(liste.length, 'chapitre')}</h3>
            <ol className="parcours-liste">
              {liste.map((ch) => (
                <li key={ch.id}>
                  <button type="button" className={`parcours-chapitre${lus.includes(ch.id) ? ' lu' : ''}`} onClick={() => aller(ch.i + 1)}>
                    <span className="parcours-numero">{lus.includes(ch.id) ? <Icone nom="juste" taille={16} /> : ch.i + 1}</span>
                    <span className="parcours-titre" dir="auto">{ch.titre}</span>
                    {bilanTests(ch.id).total > 0 && (
                      <span className={`parcours-quiz parcours-tests${bilanTests(ch.id).faits === bilanTests(ch.id).total ? ' tout-reussi' : ''}`}>
                        <Icone nom="eclair" taille={14} /> <bdi dir="ltr">{bilanTests(ch.id).faits} / {bilanTests(ch.id).total}</bdi>{' '}{t('tests')}
                      </span>
                    )}
                    {ch.quiz && <span className="parcours-quiz"><Icone nom="quiz" taille={14} />{' '}{t('mini-quiz')}</span>}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )
      })}
    </section>
  )
}

// Un chapitre : son texte, son mini-quiz, et la navigation
function Chapitre({ chapitre, numero, total, aller, lu, marquerLu, bilan }) {
  const suivant = () => { marquerLu(); aller(numero < total ? numero + 1 : 0) }
  return (
    <div className="chapitre-cours">
      <p className="sur-titre">{t('Chapitre')}{' '}{numero}{' '}{t('sur')}{' '}{total} · <BadgeNiveau niveau={chapitre.niveau} /></p>
      <h2 className="chapitre-titre" dir="auto">{chapitre.titre}</h2>
      {bilan.total > 0 && (
        <p className={`chapitre-bilan${bilan.faits === bilan.total ? ' tout-reussi' : ''}`}>
          <Icone nom="eclair" taille={14} /> {bilan.faits === bilan.total ? t('Tous les tests de ce chapitre sont réussis') : t('Lisez chaque partie, puis faites son petit test : {faits} / {total} réussis', { faits: bilan.faits, total: bilan.total })}
        </p>
      )}
      <ContenuCours texte={chapitre.contenu} />
      {chapitre.quiz && (
        <div className="mini-quiz">
          <div>
            <strong><Icone nom="quiz" taille={18} />{' '}{t('Mini-quiz du chapitre')}</strong>
            <p dir="auto">{chapitre.quiz.titre} · {pluriel(chapitre.quiz.nombreQuestions, 'question')}</p>
          </div>
          <Link to={`/jouer/${chapitre.quiz.id}`} className="bouton bouton-pilule bouton-citron" onClick={marquerLu}>{t('Vérifier ce que j’ai compris')}</Link>
        </div>
      )}
      <nav className="chapitre-navigation" aria-label={t('Chapitres')}>
        <button type="button" className="bouton bouton-pilule bouton-secondaire" onClick={() => aller(numero - 1)}>
          <Icone nom="retour" taille={16} /> {numero > 1 ? t('Chapitre précédent') : t('Introduction')}
        </button>
        <button type="button" className="bouton bouton-pilule" onClick={suivant}>
          {numero < total ? t('Chapitre suivant') : lu ? t('Revenir au parcours') : t('J’ai terminé le cours')} <Icone nom="fleche" taille={16} />
        </button>
      </nav>
    </div>
  )
}
