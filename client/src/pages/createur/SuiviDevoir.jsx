import { useState } from 'react'
import { api } from '../../api.js'
import { Icone } from '../../composants/Icone.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { depuisChamp, echeanceParDefaut, formaterEcheance, versChamp } from '../../outils/echeance.js'
import { formaterDateCourte, formaterDuree, pluriel } from '../../outils/format.js'
import { formaterPoints, noteSur20 } from '../../outils/note.js'
import { t, forme } from '../../outils/langue.js'

const ETATS = { ATTENTE: t('Pas commencé'), DEMANDE: t('Pas commencé'), EN_COURS: t('En cours'), TERMINE: t('Rendu'), EXCLU: t('Exclu'), REFUSE: t('Refusé') }

// Devoir à la maison : le code à donner, la date limite (à prolonger), et où en est chaque élève
export function SuiviDevoir({ session, participants, agir, envoi, lien, qr, copier, copie, voir }) {
  const [changer, setChanger] = useState(false)
  const rendus = participants.filter((p) => p.statut === 'TERMINE').length
  const enCours = participants.filter((p) => p.statut === 'EN_COURS').length
  const depasse = session.delaiDepasse

  return (
    <div className="suivi-devoir">
      {session.classe ? (
        <section className="carte devoir-entete">
          <div className="devoir-code">
            <span className="sur-titre"><Icone nom="utilisateurs" taille={14} />{' '}{t('Devoir de la classe')}{' '}{session.classe}</span>
            <h1>{session.titre}</h1>
            <p>{t('Vos élèves le trouvent dans « Mes devoirs », connectés à leur compte. Pas de code à donner.')}</p>
          </div>
        </section>
      ) : (
      <section className="carte devoir-entete">
        <div className="devoir-code">
          <span className="sur-titre"><Icone nom="accueil" taille={14} />{' '}{t('Devoir à la maison')}</span>
          <h1>{session.titre}</h1>
          <p>{t('Donnez ce code ou ce lien à vos élèves : ils le font chez eux, quand ils veulent.')}</p>
          <span className="session-code" aria-label={`Code ${session.code}`}>{session.code.slice(0, 3)} {session.code.slice(3)}</span>
          <div className="devoir-lien">
            <code>{lien}</code>
            <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={copier}>
              <Icone nom={copie ? 'juste' : 'copier'} taille={15} /> {copie ? t('Copié') : t('Copier le lien')}
            </button>
          </div>
        </div>
        <img className="devoir-qr" src={qr} alt={t('QR code du devoir {code}', { code: session.code })} width={150} height={150} />
      </section>
      )}

      <section className={`carte devoir-limite${depasse ? ' limite-passee' : ''}`}>
        <Icone nom="chrono" taille={22} />
        <div>
          <strong>
            {!session.echeance ? t('Sans date limite : le devoir reste ouvert jusqu’à ce que vous le fermiez.')
              : depasse ? t('Date limite passée ({v1}) : plus personne ne peut commencer ni répondre.', { v1: formaterEcheance(session.echeance) })
                : t('À rendre avant le {v1}.', { v1: formaterEcheance(session.echeance) })}
          </strong>
          {depasse && <small>{t('Prolongez pour toute la classe, ou seulement pour un élève dans la liste ci-dessous.')}</small>}
        </div>
        {!changer && (
          <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setChanger(true)}>
            <Icone nom="modifier" taille={15} /> {depasse ? t('Prolonger') : t('Changer la date limite')}
          </button>
        )}
        {changer && (
          <ChoixDate actuelle={session.echeance} envoi={envoi} sansLimitePossible fermer={() => setChanger(false)}
            enregistrer={(echeance) => { agir(() => api.put(`/createur/sessions/${session.id}/echeance`, { echeance })); setChanger(false) }} />
        )}
      </section>

      <section className="carte">
        <div className="titre-actions">
          <h2 className="titre-carte">{t('Les élèves')}</h2>
          <span className="devoir-compteurs">
            <span><strong>{rendus}</strong>{' '}{forme(rendus, 'rendu')}</span>
            <span><strong>{enCours}</strong>{' '}{t('en cours')}</span>
            <span><strong>{participants.length}</strong> {session.classe ? forme(participants.length, 'élève') : forme(participants.length, 'entré')}</span>
          </span>
        </div>
        {participants.length === 0
          ? <EtatVide icone="participants" titre={t('Personne n’a encore commencé')} texte={t('Les élèves apparaissent ici dès qu’ils entrent avec le code.')} />
          : (
            <ul className="liste-devoir">
              {participants.map((p) => (
                <LigneEleve key={p.id} p={p} session={session} agir={agir} envoi={envoi} voir={voir} />
              ))}
            </ul>
          )}
      </section>

      <div className="actions-gauche">
        <button type="button" className="bouton bouton-pilule bouton-danger" disabled={envoi}
          onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/fermer`), t('Fermer le devoir et voir les résultats ? Les élèves qui ne l’ont pas fini ne pourront plus répondre.'))}>
          <Icone nom="faux" taille={16} />{' '}{t('Fermer le devoir')}
        </button>
      </div>
    </div>
  )
}

function LigneEleve({ p, session, agir, envoi, voir }) {
  const [prolonger, setProlonger] = useState(false)
  // La note, une fois le devoir rendu (pendant qu'il le fait, elle ne veut encore rien dire)
  const note = ['TERMINE', 'EXCLU'].includes(p.statut) && session.pointsTotal > 0 ? noteSur20(p.pointsObtenus, session.pointsTotal) : null
  // Sa date limite à lui, si elle est plus tard que celle de la classe
  const perso = p.echeance && session.echeance && new Date(p.echeance) > new Date(session.echeance) ? p.echeance : null
  return (
    <li className={`ligne-devoir etat-${p.statut.toLowerCase()}`}>
      <div className="ligne-devoir-nom">
        <strong>{p.nom}</strong>
        <small>
          {ETATS[p.statut] ?? p.statut}
          {p.statut === 'TERMINE' && p.termineeLe ? ` le ${formaterDateCourte(p.termineeLe)}` : ''}
          {p.dureeSecondes != null && p.statut === 'TERMINE' && ` · ${formaterDuree(p.dureeSecondes)}`}
          {voir && p.incidents?.length > 0 && ` · ${pluriel(p.incidents.length, 'alerte')}`}
        </small>
        {perso && <small className="ligne-devoir-perso"><Icone nom="chrono" taille={12} />{' '}{t('Prolongé pour lui jusqu’au')}{' '}{formaterEcheance(perso)}</small>}
      </div>
      <span className="ligne-devoir-note">{note !== null ? <><strong>{formaterPoints(note)}</strong> / 20</> : p.statut === 'TERMINE' ? `${p.score} pts` : '–'}</span>
      {session.echeance && p.statut !== 'TERMINE' && p.statut !== 'EXCLU' && (
        prolonger ? (
          <ChoixDate actuelle={perso ?? session.echeance} envoi={envoi} fermer={() => setProlonger(false)}
            retirer={perso ? () => { agir(() => api.put(`/createur/sessions/${session.id}/participants/${p.id}/echeance`, { echeance: null })); setProlonger(false) } : null}
            enregistrer={(echeance) => { agir(() => api.put(`/createur/sessions/${session.id}/participants/${p.id}/echeance`, { echeance })); setProlonger(false) }} />
        ) : (
          <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setProlonger(true)}>
            <Icone nom="chrono" taille={14} />{' '}{t('Prolonger pour')}{' '}{p.nom}
          </button>
        )
      )}
    </li>
  )
}

// Choisir une date limite : un champ date et heure, ou « sans date limite » (pour toute la classe)
function ChoixDate({ actuelle, envoi, enregistrer, fermer, sansLimitePossible = false, retirer = null }) {
  const proposee = actuelle && new Date(actuelle) > new Date() ? versChamp(actuelle) : echeanceParDefaut()
  const [valeur, setValeur] = useState(proposee)
  const [sans, setSans] = useState(false)
  const iso = depuisChamp(valeur)
  const valide = sans || (iso && new Date(iso) > new Date())
  return (
    <form className="choix-date" onSubmit={(e) => { e.preventDefault(); if (valide) enregistrer(sans ? null : iso) }}>
      <input type="datetime-local" aria-label={t('Nouvelle date limite')} disabled={sans} min={versChamp(new Date())}
        value={valeur} onChange={(e) => setValeur(e.target.value)} />
      {sansLimitePossible && (
        <label className="case"><input type="checkbox" checked={sans} onChange={(e) => setSans(e.target.checked)} />{' '}{t('Sans date limite')}</label>
      )}
      <button type="submit" className="bouton bouton-petit" disabled={envoi || !valide}>{t('Enregistrer')}</button>
      {retirer && <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={envoi} onClick={retirer}>{t('Comme la classe')}</button>}
      <button type="button" className="bouton-lien" onClick={fermer}>{t('Annuler')}</button>
      {!valide && <small className="aide aide-erreur">{t('Choisissez une date dans le futur.')}</small>}
    </form>
  )
}
