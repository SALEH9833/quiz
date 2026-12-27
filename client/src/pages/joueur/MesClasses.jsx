import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { Avatar } from '../../composants/Avatar.jsx'
import { t } from '../../outils/langue.js'

// La classe de l'élève (il n'en a qu'une). Il ne la quitte pas lui-même : c'est son professeur qui le retire.
// Sans classe : il entre le code donné par son professeur.
export function MesClasses() {
  const { donnees, erreur, chargement, recharger } = useApi('/mes-classes')
  const { state } = useLocation()
  const naviguer = useNavigate()
  const [code, setCode] = useState('')
  const propre = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const classe = donnees?.[0]

  return (
    <>
      <EnTetePage titre={t('Ma classe')} resume={t('Votre classe, votre professeur et ses avis. Les devoirs sont dans « Mes devoirs ».')} />
      {state?.message && <p className="alerte alerte-succes" role="status">{state.message}</p>}
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees && !classe && (
        <>
          <form className="carte carte-ajout-ligne" onSubmit={(e) => { e.preventDefault(); naviguer(`/classe/${propre}`) }}>
            <span className="icone-tuile"><Icone nom="cle" /></span>
            <input className="champ-nu" placeholder={t('Le code de votre classe (8 caractères)')} aria-label={t('Code de la classe')}
              value={code} maxLength={12} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" />
            <button type="submit" className="bouton bouton-pilule" disabled={propre.length !== 8}>{t('Rejoindre')}</button>
          </form>
          <EtatVide icone="utilisateurs" titre={t('Pas encore de classe')} texte={t('Entrez le code donné par votre professeur, ou ouvrez son lien d’invitation. Vous deviendrez alors élève de sa classe.')} />
        </>
      )}
      {classe && (
        <section className="carte carte-ma-classe">
          <span className="icone-tuile icone-tuile-grande"><Icone nom="utilisateurs" taille={28} /></span>
          <div>
            <p className="sur-titre">{t('Ma classe')}</p>
            <h2>{classe.nom}</h2>
            <p className="ma-classe-prof">{t('Professeur :')}{' '}<Avatar utilisateur={{ pseudo: classe.professeur, avatar: classe.avatarProfesseur }} /> <strong>{classe.professeur}</strong> · {pluriel(classe.nombreEleves, 'élève')}{' '}{t('· depuis le')}{' '}{formaterDateCourte(classe.ajouteLe)}</p>
            <p className="aide">{t('Pour changer de classe, demandez à votre professeur de vous retirer de celle-ci.')}</p>
          </div>
          <div className="carte-actions">
            <Link to={`/profil/messages?classe=${classe.id}`} className="bouton bouton-citron bouton-petit"><Icone nom="utilisateurs" taille={15} />{' '}{t('Discussion de la classe')}</Link>
            <Link to="/profil/messages" className="bouton bouton-secondaire bouton-petit"><Icone nom="courriel" taille={15} />{' '}{t('Écrire à quelqu’un')}</Link>
          </div>
        </section>
      )}
      <AvisDeMesClasses />
    </>
  )
}

// Les avis des professeurs à mes classes (« test blanc vendredi ») ; les nouveaux sont mis en avant
function AvisDeMesClasses() {
  const { donnees } = useApi('/mes-avis')
  if (!donnees?.length) return null
  return (
    <section className="carte avis-classes">
      <h2 className="titre-carte"><Icone nom="annonce" taille={18} />{' '}{t('Avis de votre professeur')}</h2>
      <ul>
        {donnees.map((a) => (
          <li key={a.id} className={a.nouveau ? 'avis-nouveau' : ''}>
            <p className="avis-entete">
              <strong dir="auto">{a.titre}</strong>
              {a.nouveau && <span className="badge statut-soumis">{t('Nouveau')}</span>}
            </p>
            <p className="avis-texte" dir="auto">{a.texte}</p>
            <small>{a.classe} · {a.professeur} · {formaterDateCourte(a.creeLe)}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}
