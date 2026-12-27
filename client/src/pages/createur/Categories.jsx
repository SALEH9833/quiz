import { useState } from 'react'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { useSession } from '../../session/useSession.js'
import { ChampRecherche } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { pluriel } from '../../outils/format.js'
import { t } from '../../outils/langue.js'
import { nomCategorie } from '../../outils/categories.js'

// chaque professeur a SES catégories (lui seul les voit), en plus des catégories communes de l'admin.
// Il les renomme et les supprime directement : les quiz d'une catégorie supprimée passent dans « Sans catégorie ».
// L'admin gère les catégories communes (et peut tout renommer ou supprimer).
export function Categories() {
  const { utilisateur } = useSession()
  const admin = utilisateur.role === 'ADMIN'
  const { donnees, erreur, chargement, recharger } = useApi('/createur/categories')
  const [nom, setNom] = useState('')
  const [recherche, setRecherche] = useState('')
  const [edition, setEdition] = useState(null)        // { id, nom } de la catégorie en cours de renommage
  const action = useEnvoi()

  function ajouter(e) {
    e.preventDefault()
    action.envoyer(() => api.post('/createur/categories', { nom })).then(() => { setNom(''); recharger() }).catch(() => {})
  }
  function renommer(e) {
    e.preventDefault()
    action.envoyer(() => api.patch(`/createur/categories/${edition.id}`, { nom: edition.nom }))
      .then(() => { setEdition(null); recharger() }).catch(() => {})
  }
  function supprimer(c) {
    const suite = c.nombreQuiz > 0
      ? t('\n\n{quiz} dans « Sans catégorie » (rien n’est perdu).', { quiz: pluriel(c.nombreQuiz, 'quiz passera', 'quiz passeront') })
      : ''
    if (!window.confirm(t('Supprimer la catégorie « {nom} » ?{suite}', { nom: c.nom, suite }))) return
    action.envoyer(() => api.supprimer(`/createur/categories/${c.id}`)).then(recharger).catch(() => {})
  }

  const texte = recherche.trim().toLowerCase()
  const toutes = donnees?.categories ?? []
  const visibles = toutes.filter((c) => !texte || c.nom.toLowerCase().includes(texte))
  const miennes = visibles.filter((c) => !c.commune)
  const communes = visibles.filter((c) => c.commune)

  const carte = (c) => (
    <li key={c.id} className="carte-element">
      {edition?.id === c.id ? (
        <form className="renommer" onSubmit={renommer}>
          <input className="champ-nu champ-encadre" aria-label={t('Nouveau nom pour {nom}', { nom: c.nom })} autoFocus
            required minLength={2} maxLength={50} value={edition.nom} onChange={(e) => setEdition({ ...edition, nom: e.target.value })} />
          <div className="carte-actions">
            <button type="submit" className="bouton bouton-petit" disabled={action.envoi}><Icone nom="juste" taille={16} />{' '}{t('Enregistrer')}</button>
            <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setEdition(null)}>{t('Annuler')}</button>
          </div>
        </form>
      ) : (
        <>
          <div className="carte-element-haut">
            <span className="icone-tuile"><Icone nom="etiquette" /></span>
            <div className="carte-element-titre">
              <strong>{nomCategorie(c.nom)}</strong>
              <small>
                {pluriel(c.nombreQuiz, 'quiz', 'quiz')}
                {' · '}{c.commune ? t('commune à tous') : c.parMoi ? t('à vous seul') : t('de {v1}', { v1: c.createur ?? 'un compte supprimé' })}
              </small>
            </div>
          </div>
          {c.modifiable && (
            <div className="carte-actions">
              <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setEdition({ id: c.id, nom: c.nom })}>
                <Icone nom="modifier" taille={16} />{' '}{t('Renommer')}
              </button>
              <button type="button" className="bouton bouton-danger bouton-petit pousse-droite" disabled={action.envoi} onClick={() => supprimer(c)}>
                <Icone nom="supprimer" taille={16} />{' '}{t('Supprimer')}
              </button>
            </div>
          )}
        </>
      )}
    </li>
  )

  return (
    <>
      <EnTetePage titre={t('Catégories')}
        resume={admin
          ? t('Les catégories communes servent à tous les professeurs et au catalogue. Supprimer une catégorie range ses quiz dans « Sans catégorie ».')
          : t('Vos catégories ne sont visibles que par vous. Supprimez-les quand vous voulez : leurs quiz passent dans « Sans catégorie ».')} />

      <form className="carte carte-ajout-ligne" onSubmit={ajouter}>
        <span className="icone-tuile"><Icone nom="plus" /></span>
        <input className="champ-nu" placeholder={admin ? t('Nouvelle catégorie commune') : t('Nom de votre nouvelle catégorie')} aria-label={t('Nouvelle catégorie')}
          required minLength={2} maxLength={50} value={nom} onChange={(e) => setNom(e.target.value)} />
        <button type="submit" className="bouton bouton-pilule" disabled={action.envoi}>{t('Ajouter')}</button>
      </form>

      <div className="barre-outils">
        <ChampRecherche valeur={recherche} changer={setRecherche} placeholder={t('Chercher une catégorie')} maxLength={50} />
        {donnees && <span className="liste-compte">{pluriel(toutes.length, 'catégorie')}</span>}
      </div>

      <MessageErreur erreur={action.erreur ?? erreur} reessayer={erreur ? recharger : undefined} />
      {chargement && !donnees && <Chargement />}

      {donnees && donnees.sansCategorie > 0 && (
        <p className="alerte alerte-info">
          <Icone nom="etiquette" taille={16} /> {pluriel(donnees.sansCategorie, 'quiz', 'quiz')} {admin ? '' : t('à vous ')}
          {donnees.sansCategorie > 1 ? t('sont') : t('est')}{' '}{t('« Sans catégorie » : rangez-les depuis leur fiche (Modifier).')}
        </p>
      )}

      {donnees && (
        <>
          <h2 className="titre-groupe">{admin ? t('Catégories des professeurs') : t('Mes catégories')}</h2>
          {miennes.length === 0
            ? <p className="vide">{admin ? t('Aucune catégorie personnelle.') : t('Vous n’avez pas encore de catégorie à vous : ajoutez-en une ci-dessus.')}</p>
            : <ul className="grille-cartes grille-cartes-larges">{miennes.map(carte)}</ul>}

          <h2 className="titre-groupe">{t('Catégories communes')}</h2>
          {communes.length === 0
            ? <p className="vide">{t('Aucune.')}</p>
            : <ul className="grille-cartes grille-cartes-larges">{communes.map(carte)}</ul>}
        </>
      )}
    </>
  )
}
