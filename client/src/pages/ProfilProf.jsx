import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { useTitre } from '../hooks/useTitre.js'
import { Avatar } from '../composants/Avatar.jsx'
import { BoutonAbonnement } from '../composants/BoutonAbonnement.jsx'
import { CarteCours } from '../composants/CarteCours.jsx'
import { CarteQuiz } from '../composants/CarteQuiz.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { EtatVide } from '../composants/EtatVide.jsx'
import { Icone } from '../composants/Icone.jsx'
import { LienRetour } from '../composants/LienRetour.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Recommandations } from '../composants/Recommandations.jsx'
import { suivreSouris } from '../outils/souris.js'
import { pluriel } from '../outils/format.js'
import { useSession } from '../session/useSession.js'
import { t } from '../outils/langue.js'

// La page publique d'un professeur : qui il est, comment le contacter, ses quiz publics, et s'abonner
export function ProfilProf() {
  const { pseudo } = useParams()
  const page = useApi(`/profs/${encodeURIComponent(pseudo)}`)
  useTitre(page.donnees?.pseudo ?? 'Professeur')
  const [abonnement, setAbonnement] = useState(null)   // après un clic : { abonne, courriels, abonnes }
  // Connexion ou déconnexion (ici ou dans un autre onglet) : la page se recharge pour la bonne personne
  const { utilisateur } = useSession()
  const qui = utilisateur?.id ?? (utilisateur === undefined ? undefined : null)
  const { recharger } = page
  useEffect(() => { if (qui !== undefined) recharger() }, [qui, recharger])
  if (page.chargement && !page.donnees) return <Chargement />
  if (page.erreur) return <MessageErreur erreur={page.erreur} reessayer={page.recharger} />
  const donnees = page.donnees
  if (!donnees) return null
  // « Modifier mon profil » seulement pour le professeur connecté sur sa propre page, jamais pour un visiteur
  const p = { ...donnees, moi: Boolean(donnees.moi && utilisateur && utilisateur.pseudo === donnees.pseudo) }
  const etat = abonnement ?? { abonne: p.abonne, courriels: p.courriels, abonnes: p.abonnes }
  const contact = p.contact ?? {}
  const aContact = contact.courriel || contact.whatsapp || contact.lien

  return (
    <section className="page-prof">
      <LienRetour to="/cours?vue=profs">{t('Professeurs')}</LienRetour>
      <header className="carte entete-prof">
        <Avatar utilisateur={p} grand />
        <div className="entete-prof-texte">
          <p className="sur-titre">{t('Professeur')}</p>
          <h1>{p.pseudo}</h1>
          {(p.matiere || p.etablissement) && <p className="meta" dir="auto">{[p.matiere, p.etablissement].filter(Boolean).join(' · ')}</p>}
          {p.bio && <p className="entete-prof-bio" dir="auto">{p.bio}</p>}
          <p className="carte-prof-chiffres">
            <span><Icone nom="utilisateurs" taille={15} /> {pluriel(etat.abonnes, 'abonné')}</span>
            <span><Icone nom="quiz" taille={15} /> {pluriel(p.quiz.length, 'quiz publié', 'quiz publiés')}</span>
            {p.cours.length > 0 && <span><Icone nom="guide" taille={15} /> {pluriel(p.cours.length, 'cours', 'cours')}</span>}
            {p.recommandations.filter((r) => !r.masque).length > 0 && (
              <a href="#titre-recommandations"><Icone nom="jaime" taille={15} /> {pluriel(p.recommandations.filter((r) => !r.masque).length, 'recommandation')}</a>
            )}
          </p>
        </div>
        <div className="entete-prof-actions">
          {p.moi
            ? <Link to="/createur/profil" className="bouton bouton-pilule bouton-secondaire"><Icone nom="modifier" taille={16} />{' '}{t('Modifier mon profil')}</Link>
            : <BoutonAbonnement pseudo={p.pseudo} etat={etat} changer={setAbonnement} />}
        </div>
      </header>

      {aContact && (
        <section className="carte contact-prof" aria-labelledby="titre-contact">
          <h2 id="titre-contact">{t('Contacter')}{' '}{p.pseudo}</h2>
          <div className="contact-prof-liens">
            {contact.courriel && <a href={`mailto:${contact.courriel}`} className="bouton bouton-secondaire bouton-petit"><Icone nom="courriel" taille={15} /> {contact.courriel}</a>}
            {contact.whatsapp && (
              <a href={`https://wa.me/${contact.whatsapp.replace('+', '')}`} target="_blank" rel="noopener noreferrer" className="bouton bouton-secondaire bouton-petit">
                <Icone nom="commentaire" taille={15} />{' '}{t('WhatsApp')}
              </a>
            )}
            {contact.lien && (
              <a href={contact.lien} target="_blank" rel="noopener noreferrer nofollow" className="bouton bouton-secondaire bouton-petit">
                <Icone nom="site" taille={15} /> {new URL(contact.lien).hostname}
              </a>
            )}
          </div>
        </section>
      )}

      {p.cours.length > 0 && (
        <section className="feuille" aria-labelledby="titre-cours-prof">
          <div className="feuille-entete">
            <h2 className="feuille-titre" id="titre-cours-prof">{t('Ses cours')}</h2>
          </div>
          <div className="grille" onPointerMove={suivreSouris}>
            {p.cours.map((c, i) => <CarteCours key={c.id} cours={c} rang={i} sansProf />)}
          </div>
        </section>
      )}

      <section className="feuille" aria-labelledby="titre-quiz-prof">
        <div className="feuille-entete">
          <h2 className="feuille-titre" id="titre-quiz-prof">{t('Ses quiz')}</h2>
        </div>
        {p.quiz.length === 0
          ? <EtatVide icone="quiz" titre={t('Pas encore de quiz public')} texte={t('Abonnez-vous : vous verrez ses prochains quiz dans votre espace.')} />
          : (
            <div className="grille" onPointerMove={suivreSouris}>
              {p.quiz.map((q, i) => <CarteQuiz key={q.id} quiz={{ ...q, createur: p.pseudo }} rang={i} sansProf />)}
            </div>
          )}
      </section>
      <Recommandations key={p.maRecommandation ?? ''} prof={p} recharger={page.recharger} />
    </section>
  )
}
