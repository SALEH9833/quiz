import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'

// Les classes de l'élève : celles où un professeur l'a inscrit, ou qu'il a rejointes avec un code
export function MesClasses() {
  const { donnees, erreur, chargement, recharger } = useApi('/mes-classes')
  const action = useEnvoi()
  const { state } = useLocation()
  const naviguer = useNavigate()
  const [code, setCode] = useState('')
  const propre = code.toUpperCase().replace(/[^A-Z0-9]/g, '')

  function quitter(c) {
    if (!window.confirm(`Quitter la classe « ${c.nom} » ? Vous pourrez la rejoindre de nouveau avec son code.`)) return
    action.envoyer(() => api.supprimer(`/mes-classes/${c.id}`)).then(recharger).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre="Mes classes" resume="Les classes de vos professeurs et leurs avis. Les devoirs sont dans « Mes devoirs »." />
      {state?.message && <p className="alerte alerte-succes" role="status">{state.message}</p>}
      <form className="carte carte-ajout-ligne" onSubmit={(e) => { e.preventDefault(); naviguer(`/classe/${propre}`) }}>
        <span className="icone-tuile"><Icone nom="cle" /></span>
        <input className="champ-nu" placeholder="Le code de la classe (8 caractères)" aria-label="Code de la classe"
          value={code} maxLength={12} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" />
        <button type="submit" className="bouton bouton-pilule" disabled={propre.length !== 8}>Rejoindre</button>
      </form>
      <AvisDeMesClasses />
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur ?? action.erreur} reessayer={erreur ? recharger : undefined} />
      {donnees?.length === 0 && (
        <EtatVide icone="utilisateurs" titre="Aucune classe pour l’instant" texte="Entrez le code donné par votre professeur, ou ouvrez son lien d’invitation." />
      )}
      {donnees?.length > 0 && (
        <ul className="grille-cartes grille-cartes-larges">
          {donnees.map((c) => (
            <li key={c.id} className="carte-element">
              <div className="carte-element-haut">
                <span className="icone-tuile"><Icone nom="utilisateurs" /></span>
                <div className="carte-element-titre">
                  <strong>{c.nom}</strong>
                  <small>Professeur : {c.professeur} · depuis le {formaterDateCourte(c.ajouteLe)}</small>
                </div>
              </div>
              <div className="carte-element-meta"><span>{pluriel(c.nombreEleves, 'élève')}</span></div>
              <div className="carte-actions">
                <button type="button" className="bouton bouton-secondaire bouton-petit pousse-droite" disabled={action.envoi} onClick={() => quitter(c)}>
                  Quitter la classe
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

// Les avis des professeurs à mes classes (« test blanc vendredi ») ; les nouveaux sont mis en avant
function AvisDeMesClasses() {
  const { donnees } = useApi('/mes-avis')
  if (!donnees?.length) return null
  return (
    <section className="carte avis-classes">
      <h2 className="titre-carte"><Icone nom="annonce" taille={18} /> Avis de vos professeurs</h2>
      <ul>
        {donnees.map((a) => (
          <li key={a.id} className={a.nouveau ? 'avis-nouveau' : ''}>
            <p className="avis-entete">
              <strong dir="auto">{a.titre}</strong>
              {a.nouveau && <span className="badge statut-soumis">Nouveau</span>}
            </p>
            <p className="avis-texte" dir="auto">{a.texte}</p>
            <small>{a.classe} · {a.professeur} · {formaterDateCourte(a.creeLe)}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}
