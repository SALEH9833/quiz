import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDuree, pluriel } from '../../outils/format.js'
import { t } from '../../outils/langue.js'

const STATUTS = {
  A_PASSER: { libelle: t('À passer'), classe: 'statut-soumis' },
  EN_COURS: { libelle: t('Interrompu'), classe: 'statut-refuse' },
  TERMINE: { libelle: t('Rendu'), classe: 'statut-publie' },
  EXCLU: { libelle: t('Exclu'), classe: 'statut-refuse' },
  FERME: { libelle: t('Fermé'), classe: 'statut-archive' },
}

// Les examens auxquels mes professeurs m'ont inscrit
export function MesExamens() {
  const { donnees, erreur, chargement, recharger } = useApi('/examens')
  const { state } = useLocation()
  const naviguer = useNavigate()
  const [code, setCode] = useState('')
  const propre = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return (
    <>
      <EnTetePage titre={t('Mes examens')} resume={t('Les examens proposés par vos professeurs. Ils se passent en plein écran, sous surveillance.')} />
      {state?.message && <p className="alerte alerte-succes" role="status">{state.message}</p>}
      <form className="carte carte-ajout-ligne" onSubmit={(e) => { e.preventDefault(); naviguer(`/invitation/${propre}`) }}>
        <span className="icone-tuile"><Icone nom="cle" /></span>
        <input className="champ-nu" placeholder={t('Un code d’invitation ? (8 caractères)')} aria-label={t('Code d’invitation')}
          value={code} maxLength={12} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" />
        <button type="submit" className="bouton bouton-pilule" disabled={propre.length !== 8}>{t('Rejoindre')}</button>
      </form>
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees?.length === 0 && (
        <EtatVide icone="examen" titre={t('Aucun examen pour l’instant')} texte={t('Quand un professeur vous inscrit à un examen, il apparaît ici.')} />
      )}
      {donnees?.length > 0 && (
        <ul className="grille-cartes grille-cartes-larges">
          {donnees.map((x) => (
            <li key={x.id} className="carte-element">
              <div className="carte-element-haut">
                <span className="icone-tuile"><Icone nom="examen" /></span>
                <div className="carte-element-titre">
                  <strong>{x.titre}</strong>
                  <small>{x.categorie}{' '}{t('· proposé par')}{' '}{x.professeur}</small>
                </div>
                <span className={`badge ${STATUTS[x.statut].classe}`}>{STATUTS[x.statut].libelle}</span>
              </div>
              <div className="carte-element-meta">
                <span>{pluriel(x.nombreQuestions, 'question')}</span>
                <span>{formaterDuree(x.dureeTotale)}{' '}{t('au total')}</span>
                {x.score !== null && <strong>{x.score}{' '}{t('points')}</strong>}
              </div>
              {x.statut === 'A_PASSER' && (
                <div className="carte-actions">
                  <Link to={`/examen/${x.id}`} className="bouton bouton-citron bouton-petit"><Icone nom="jouer" taille={16} />{' '}{t('Passer l’examen')}</Link>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
