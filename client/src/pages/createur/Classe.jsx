import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { analyserEleves, MAX_ELEVES, telechargerModeleEleves } from '../../outils/importEleves.js'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { copierTexte } from '../../outils/pressePapiers.js'
import { formaterPoints, noteSur20 } from '../../outils/note.js'
import { Avatar } from '../../composants/Avatar.jsx'

// Une classe : le code à donner, ajouter des élèves (un par un ou une liste), la liste des élèves
export function Classe() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const { donnees, erreur, chargement, recharger } = useApi(`/createur/classes/${id}`)
  const action = useEnvoi()
  const [bilan, setBilan] = useState(null)

  if (chargement && !donnees) return <Chargement />
  if (erreur && !donnees) return <><LienRetour to="/createur/classes">Mes classes</LienRetour><MessageErreur erreur={erreur} reessayer={recharger} /></>
  const { classe, eleves } = donnees
  const agir = (appel, confirmation) => {
    if (confirmation && !window.confirm(confirmation)) return
    action.envoyer(appel).then(recharger).catch(() => {})
  }
  const importer = (liste) => action.envoyer(() => api.post(`/createur/classes/${id}/eleves/import`, { eleves: liste }))
    .then((r) => { setBilan(r); recharger(); return r })
  const enAttente = eleves.filter((e) => !e.active).length

  function renommer() {
    const nom = window.prompt('Nouveau nom de la classe', classe.nom)
    if (nom && nom.trim() !== classe.nom) agir(() => api.patch(`/createur/classes/${id}`, { nom }))
  }
  function supprimer() {
    if (!window.confirm(`Supprimer la classe « ${classe.nom} » ? Les comptes des élèves restent, seule la classe disparaît.`)) return
    action.envoyer(() => api.supprimer(`/createur/classes/${id}`)).then(() => naviguer('/createur/classes')).catch(() => {})
  }

  return (
    <>
      <LienRetour to="/createur/classes">Mes classes</LienRetour>
      <EnTetePage titre={classe.nom} surTitre="Classe" resume={`${pluriel(eleves.length, 'élève')}${enAttente ? ` · ${enAttente} compte${enAttente > 1 ? 's' : ''} pas encore activé${enAttente > 1 ? 's' : ''}` : ''}`}>
        <Link to={`/createur/sessions?classe=${id}`} className="bouton bouton-citron bouton-petit"><Icone nom="accueil" taille={15} /> Donner un devoir</Link>
        <Link to={`/createur/messages?classe=${id}`} className="bouton bouton-secondaire bouton-petit"><Icone nom="utilisateurs" taille={15} /> Discussion</Link>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={renommer}><Icone nom="modifier" taille={15} /> Renommer</button>
        <button type="button" className="bouton bouton-danger bouton-petit" onClick={supprimer}><Icone nom="supprimer" taille={15} /> Supprimer</button>
      </EnTetePage>
      <MessageErreur erreur={action.erreur} />

      <AvisClasse classeId={id} nombreEleves={eleves.length} />

      <TableauNotes classeId={id} nomClasse={classe.nom} />

      <CarteInvitation classe={classe} agir={agir} envoi={action.envoi} />

      <section className="carte">
        <h2 className="titre-carte">Ajouter des élèves</h2>
        <AjoutUnEleve importer={importer} envoi={action.envoi} />
        <ImportListe importer={importer} envoi={action.envoi} />
        {bilan && <Bilan bilan={bilan} fermer={() => setBilan(null)} />}
      </section>

      <section className="carte">
        <h2 className="titre-carte">Les élèves</h2>
        {eleves.length === 0
          ? <EtatVide icone="utilisateurs" titre="Aucun élève pour l’instant" texte="Donnez le code de la classe, ou ajoutez vos élèves ci-dessus." />
          : (
            <div className="tableau-defilant">
              <table className="tableau tableau-eleves">
                <thead><tr><th>Élève</th><th>Pseudo</th><th>E-mail</th><th>Compte</th><th><span className="visuellement-cache">Actions</span></th></tr></thead>
                <tbody>
                  {eleves.map((e) => (
                    <tr key={e.id}>
                      <td><strong>{[e.prenom, e.nom].filter(Boolean).join(' ') || e.pseudo}</strong><small className="cellule-sous">depuis le {formaterDateCourte(e.ajouteLe)}</small></td>
                      <td><span className="cellule-joueur"><Avatar utilisateur={e} /> {e.pseudo}</span></td>
                      <td className="cellule-email">{e.email}</td>
                      <td>{e.active
                        ? <span className="badge statut-publie">Activé</span>
                        : <span className="badge statut-soumis">En attente</span>}</td>
                      <td><div className="cellule-actions">
                        {!e.active && (
                          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi}
                            onClick={() => agir(() => api.post(`/createur/classes/${id}/eleves/${e.id}/activation`), `Renvoyer le lien d’activation à ${e.email} ?`)}>
                            <Icone nom="courriel" taille={14} /> Renvoyer le lien
                          </button>
                        )}
                        <button type="button" className="bouton-icone" aria-label={`Retirer ${e.pseudo} de la classe`} title="Retirer de la classe" disabled={action.envoi}
                          onClick={() => agir(() => api.supprimer(`/createur/classes/${id}/eleves/${e.id}`), `Retirer ${e.pseudo} de la classe ? Son compte reste.`)}>
                          <Icone nom="supprimer" taille={16} />
                        </button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>
    </>
  )
}

// Le code et le lien à donner aux élèves qui ont déjà un compte (ou qui en créent un)
function CarteInvitation({ classe, agir, envoi }) {
  const [copie, setCopie] = useState(false)
  const lien = classe.codeInvitation ? `${window.location.origin}/classe/${classe.codeInvitation}` : null
  const copier = () => copierTexte(lien).then(() => { setCopie(true); setTimeout(() => setCopie(false), 2000) }).catch(() => {})
  return (
    <section className="carte classe-invitation">
      <div>
        <h2 className="titre-carte">Rejoindre la classe</h2>
        {lien ? (
          <>
            <p className="aide">Les élèves entrent ce code dans « Mes classes », ou ouvrent le lien. Ils se connectent (ou créent leur compte) puis rejoignent.</p>
            <span className="code-classe" aria-label={`Code ${classe.codeInvitation}`}>{classe.codeInvitation}</span>
            <div className="devoir-lien">
              <code>{lien}</code>
              <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={copier}>
                <Icone nom={copie ? 'juste' : 'copier'} taille={15} /> {copie ? 'Copié' : 'Copier le lien'}
              </button>
            </div>
          </>
        ) : <p className="aide">Les invitations sont fermées : personne ne peut rejoindre la classe avec un code.</p>}
      </div>
      <div className="carte-actions">
        <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={envoi}
          onClick={() => agir(() => api.post(`/createur/classes/${classe.id}/code`), lien ? 'Changer le code ? L’ancien ne marchera plus.' : null)}>
          <Icone nom="cle" taille={15} /> {lien ? 'Changer le code' : 'Ouvrir les invitations'}
        </button>
        {lien && (
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={envoi}
            onClick={() => agir(() => api.supprimer(`/createur/classes/${classe.id}/code`), 'Fermer les invitations ? Plus personne ne pourra rejoindre avec un code.')}>
            Fermer les invitations
          </button>
        )}
      </div>
    </section>
  )
}

// Un seul élève : prénom, nom, e-mail
function AjoutUnEleve({ importer, envoi }) {
  const [eleve, setEleve] = useState({ prenom: '', nom: '', email: '' })
  const changer = (cle) => (e) => setEleve({ ...eleve, [cle]: e.target.value })
  function ajouter(e) {
    e.preventDefault()
    importer([{ ...eleve, nom: eleve.nom.trim() || undefined }]).then(() => setEleve({ prenom: '', nom: '', email: '' })).catch(() => {})
  }
  return (
    <form className="ajout-eleve" onSubmit={ajouter}>
      <input required placeholder="Prénom" aria-label="Prénom" maxLength={50} value={eleve.prenom} onChange={changer('prenom')} />
      <input placeholder="Nom (facultatif)" aria-label="Nom" maxLength={50} value={eleve.nom} onChange={changer('nom')} />
      <input required type="email" placeholder="E-mail" aria-label="E-mail" maxLength={255} value={eleve.email} onChange={changer('email')} />
      <button type="submit" className="bouton bouton-pilule bouton-petit" disabled={envoi}><Icone nom="plus" taille={15} /> Ajouter</button>
    </form>
  )
}

// Une liste : un fichier Excel ou CSV (Prénom, Nom, E-mail), vu avant d'inscrire
function ImportListe({ importer, envoi }) {
  const [fichier, setFichier] = useState(null)
  const [resultat, setResultat] = useState(null)
  const [erreur, setErreur] = useState(null)

  async function choisir(e) {
    const f = e.target.files?.[0]
    setFichier(f ?? null)
    setResultat(null)
    setErreur(null)
    if (!f) return
    try {
      const r = await analyserEleves(f)
      if (r.erreurEntete) setErreur(new Error(r.erreurEntete))
      else if (r.eleves.length === 0 && r.erreurs.length === 0) setErreur(new Error('Aucun élève trouvé dans le fichier'))
      else setResultat(r)
    } catch (err) {
      setErreur(new Error(err.message || 'Fichier illisible : enregistrez-le en .xlsx ou .csv'))
    }
  }
  const trop = resultat && resultat.eleves.length > MAX_ELEVES

  return (
    <div className="import-eleves">
      <p className="aide">
        Ou une liste : un fichier Excel ou CSV avec les colonnes <strong>Prénom</strong>, <strong>Nom</strong> (facultatif) et <strong>E-mail</strong>, {MAX_ELEVES} élèves au plus.
        {' '}Chaque élève sans compte en reçoit un, avec un e-mail pour choisir son mot de passe ; un élève qui a déjà un compte est simplement ajouté.
        {' '}<button type="button" className="bouton-lien lien-essai" onClick={telechargerModeleEleves}><Icone nom="telecharger" taille={14} /> Le modèle à remplir</button>
      </p>
      <label className="zone-fichier">
        <Icone nom="telecharger" taille={18} />
        <span>{fichier ? fichier.name : 'Choisir un fichier .xlsx ou .csv'}</span>
        <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={choisir} />
      </label>
      <MessageErreur erreur={erreur} />
      {resultat && (
        <>
          <p className={`alerte ${resultat.erreurs.length ? 'alerte-info' : 'alerte-succes'}`}>
            {pluriel(resultat.eleves.length, 'élève prêt', 'élèves prêts')}{resultat.erreurs.length ? ` · ${pluriel(resultat.erreurs.length, 'ligne à corriger', 'lignes à corriger')} (ignorée${resultat.erreurs.length > 1 ? 's' : ''})` : ''}
          </p>
          <div className="tableau-defilant">
            <table className="tableau-import">
              <thead><tr><th>Ligne</th><th>Prénom</th><th>Nom</th><th>E-mail</th></tr></thead>
              <tbody>
                {[...resultat.eleves, ...resultat.erreurs].sort((a, b) => a.numero - b.numero).map((l) => (l.erreur
                  ? <tr key={l.numero} className="ligne-erreur"><td>{l.numero}</td><td colSpan={3}><Icone nom="alerte" taille={14} /> {l.erreur}</td></tr>
                  : <tr key={l.numero}><td>{l.numero}</td><td>{l.prenom}</td><td>{l.nom}</td><td>{l.email}</td></tr>))}
              </tbody>
            </table>
          </div>
          {trop && <p className="alerte alerte-erreur">{MAX_ELEVES} élèves au plus par import : coupez la liste en plusieurs fichiers.</p>}
          <button type="button" className="bouton bouton-pilule bouton-citron" disabled={envoi || trop || resultat.eleves.length === 0}
            onClick={() => importer(resultat.eleves.map(({ prenom, nom, email }) => ({ prenom, nom: nom || undefined, email })))
              .then(() => { setResultat(null); setFichier(null) }).catch(() => {})}>
            {envoi ? 'Inscription…' : `Inscrire ${pluriel(resultat.eleves.length, 'élève')}`}
          </button>
        </>
      )}
    </div>
  )
}

function Bilan({ bilan, fermer }) {
  const morceaux = [
    bilan.crees && `${pluriel(bilan.crees, 'compte créé', 'comptes créés')} (e-mail d’activation envoyé)`,
    bilan.ajoutes && `${pluriel(bilan.ajoutes, 'élève', 'élèves')} qui avai${bilan.ajoutes > 1 ? 'ent' : 't'} déjà un compte, ajouté${bilan.ajoutes > 1 ? 's' : ''} et prévenu${bilan.ajoutes > 1 ? 's' : ''}`,
    bilan.deja && `${pluriel(bilan.deja, 'élève déjà dans la classe', 'élèves déjà dans la classe')}`,
  ].filter(Boolean)
  return (
    <div className="alerte alerte-succes bilan-import" role="status">
      <div>
        <strong>C’est fait :</strong> {morceaux.join(' · ') || 'rien à ajouter'}.
        {bilan.erreurs.length > 0 && (
          <ul>{bilan.erreurs.map((e) => <li key={e.email}>{e.email} : {e.erreur}</li>)}</ul>
        )}
      </div>
      <button type="button" className="bouton-icone" aria-label="Fermer" onClick={fermer}><Icone nom="faux" taille={16} /></button>
    </div>
  )
}

// Le tableau de notes : un élève par ligne, un devoir de la classe par colonne (note sur 20), et la moyenne
function TableauNotes({ classeId, nomClasse }) {
  const { donnees } = useApi(`/createur/classes/${classeId}/notes`)
  if (!donnees || donnees.devoirs.length === 0) return null
  const { devoirs, eleves } = donnees
  const sur20 = (n, d) => (n?.rendu || n?.exclu ? noteSur20(n.pointsObtenus, d.pointsTotal) : null)
  const moyenne = (e) => {
    const notes = e.notes.map((n, i) => sur20(n, devoirs[i])).filter((n) => n !== null)
    return notes.length ? notes.reduce((a, b) => a + b, 0) / notes.length : null
  }
  const nom = (e) => [e.prenom, e.nom].filter(Boolean).join(' ') || e.pseudo

  // Export CSV (s'ouvre dans Excel) : les mêmes colonnes que le tableau
  function exporter() {
    // Une cellule qui commence par = + - @ serait exécutée comme une formule par Excel : on la neutralise
    const cellule = (t) => { const v = String(t ?? ''); return `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"` }
    const lignes = [
      ['Élève', 'Pseudo', ...devoirs.map((d) => d.titre), 'Moyenne /20'],
      ...eleves.map((e) => [nom(e), e.pseudo, ...e.notes.map((n, i) => { const v = sur20(n, devoirs[i]); return v === null ? '' : String(v).replace('.', ',') }),
        moyenne(e) === null ? '' : String(Math.round(moyenne(e) * 100) / 100).replace('.', ',')]),
    ]
    const texte = '\uFEFF' + lignes.map((l) => l.map(cellule).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `notes-${nomClasse.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section className="carte">
      <div className="titre-actions">
        <h2 className="titre-carte">Tableau de notes</h2>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={exporter}><Icone nom="excel" taille={15} /> Exporter (Excel)</button>
      </div>
      <div className="tableau-defilant">
        <table className="tableau-import tableau-notes">
          <thead>
            <tr><th>Élève</th>{devoirs.map((d) => <th key={d.id} title={d.titre}>{d.titre}</th>)}<th>Moyenne</th></tr>
          </thead>
          <tbody>
            {eleves.map((e) => (
              <tr key={e.id}>
                <td><strong>{nom(e)}</strong></td>
                {e.notes.map((n, i) => {
                  const v = sur20(n, devoirs[i])
                  return <td key={devoirs[i].id} className={v === null ? 'note-vide' : ''}>{v !== null ? formaterPoints(v) : n ? 'en cours' : '–'}</td>
                })}
                <td><strong>{moyenne(e) === null ? '–' : formaterPoints(Math.round(moyenne(e) * 100) / 100)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small className="aide">Notes sur 20. « – » : pas rendu (ou pas commencé).</small>
    </section>
  )
}

// Prévenir toute la classe : un avis (titre et texte), et un e-mail à chacun si on le veut
function AvisClasse({ classeId, nombreEleves }) {
  const avis = useApi(`/createur/classes/${classeId}/avis`)
  const action = useEnvoi()
  const [titre, setTitre] = useState('')
  const [texte, setTexte] = useState('')
  const [courriel, setCourriel] = useState(false)
  const [envoye, setEnvoye] = useState(null)

  function publier(e) {
    e.preventDefault()
    action.envoyer(() => api.post(`/createur/classes/${classeId}/avis`, { titre, texte, courriel }))
      .then((a) => { setTitre(''); setTexte(''); setCourriel(false); setEnvoye(a); avis.recharger() }).catch(() => {})
  }
  return (
    <section className="carte">
      <h2 className="titre-carte">Prévenir la classe</h2>
      <form className="formulaire-avis" onSubmit={publier}>
        <input required maxLength={120} placeholder="Titre (ex. Test blanc vendredi)" aria-label="Titre de l’avis" value={titre} onChange={(e) => setTitre(e.target.value)} />
        <textarea required maxLength={2000} rows={3} placeholder="Le message à toute la classe" aria-label="Texte de l’avis" value={texte} onChange={(e) => setTexte(e.target.value)} />
        <label className="case">
          <input type="checkbox" checked={courriel} onChange={(e) => setCourriel(e.target.checked)} />
          Envoyer aussi par e-mail aux {pluriel(nombreEleves, 'élève')}
        </label>
        <button type="submit" className="bouton bouton-pilule bouton-petit" disabled={action.envoi || !titre.trim() || !texte.trim()}>
          <Icone nom="annonce" taille={15} /> {action.envoi ? 'Publication…' : 'Publier l’avis'}
        </button>
      </form>
      <MessageErreur erreur={action.erreur} />
      {envoye && <p className="alerte alerte-succes" role="status">Avis publié{envoye.courriels ? `, et envoyé par e-mail à ${pluriel(envoye.courriels, 'élève')}` : ''}.</p>}
      {avis.donnees?.length > 0 && (
        <ul className="liste-avis">
          {avis.donnees.map((a) => (
            <li key={a.id}>
              <div>
                <strong dir="auto">{a.titre}</strong>
                <p dir="auto">{a.texte}</p>
                <small>{formaterDateCourte(a.creeLe)}</small>
              </div>
              <button type="button" className="bouton-icone" aria-label={`Supprimer l’avis ${a.titre}`} disabled={action.envoi}
                onClick={() => { if (window.confirm('Supprimer cet avis ?')) action.envoyer(() => api.supprimer(`/createur/classes/${classeId}/avis/${a.id}`)).then(avis.recharger).catch(() => {}) }}>
                <Icone nom="supprimer" taille={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
