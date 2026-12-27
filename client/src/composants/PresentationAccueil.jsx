import { Link } from 'react-router'
import { Apparition } from './Apparition.jsx'
import { Icone } from './Icone.jsx'
import { suivreSouris } from '../outils/souris.js'
import { LiensReseaux, PhotoAuteur } from './Reseaux.jsx'
import { AUTEUR } from '../outils/auteur.js'
import { t } from '../outils/langue.js'

const ATOUTS = [
  { icone: 'direct', titre: t('En direct, en classe'), texte: t('Les élèves rejoignent avec un QR code ou un code, sans compte. Le professeur projette la question, suit chaque élève sur sa carte et voit le classement évoluer en direct.') },
  { icone: 'jouer', titre: t('Le professeur pilote'), texte: t('Un chrono de 10 s par question, que vous allongez en un clic, ou pas de chrono du tout. La correction s’affiche dès que toute la classe a répondu, puis un clic pour la question suivante.') },
  { icone: 'liste', titre: t('8 types de questions'), texte: t('Choix unique ou multiple, vrai ou faux, réponse courte, nombre avec marge d’erreur, remise en ordre, texte à trous et sondage, avec une image si besoin.') },
  { icone: 'excel', titre: t('Import depuis Excel'), texte: t('Vos questions existent déjà dans un tableur ? Importez-les en Excel, CSV, JSON ou HTML, et exportez-les dans les mêmes formats.') },
  { icone: 'site', titre: t('En français et en arabe'), texte: t('Un quiz en arabe s’affiche dans le bon sens, et les réponses courtes sont reconnues même sans les voyelles ou avec des chiffres arabes.') },
  { icone: 'examen', titre: t('Examens à distance'), texte: t('Un lien d’invitation, une date d’ouverture, et une surveillance qui signale au professeur quand un élève quitte la page.') },
]

const ETAPES = [
  { titre: t('Choisissez un quiz'), texte: t('Dans le catalogue, ou créez le vôtre avec un compte professeur.') },
  { titre: t('Répondez vite et juste'), texte: t('100 points par bonne réponse, et jusqu’à 50 points de bonus pour la rapidité.') },
  { titre: t('Progressez'), texte: t('Vos résultats, la correction de chaque question et votre place dans les classements.') },
]

// Le bas de la page d'accueil : ce que propose le site, comment jouer, et qui l'a créé
export function PresentationAccueil() {
  return (
    <div className="presentation">
      <section className="feuille" id="fonctionnalites" aria-labelledby="titre-fonctionnalites">
        <div className="feuille-entete">
          <h2 className="feuille-titre" id="titre-fonctionnalites">{t('Fonctionnalités')}</h2>
          <span className="feuille-compte">{t('Gratuit, sur ordinateur, tablette et téléphone')}</span>
        </div>
        <div className="atouts" onPointerMove={suivreSouris}>
          {ATOUTS.map((a, i) => (
            <Apparition key={a.titre} className="atout carte-dyn" delai={i * 80}>
              <span className="atout-icone"><Icone nom={a.icone} taille={22} /></span>
              <h3>{a.titre}</h3>
              <p>{a.texte}</p>
            </Apparition>
          ))}
        </div>
        <div className="presentation-actions">
          <Link to="/inscription" className="bouton bouton-pilule bouton-citron bouton-fleche">{t('Créer un compte gratuit')}{' '}<Icone nom="fleche" taille={16} /></Link>
          <Link to="/rejoindre" className="bouton bouton-pilule bouton-secondaire"><Icone nom="direct" taille={16} />{' '}{t('Rejoindre une session')}</Link>
        </div>
      </section>

      <section className="feuille" id="comment-ca-marche" aria-labelledby="titre-etapes">
        <div className="feuille-entete">
          <h2 className="feuille-titre" id="titre-etapes">{t('Comment ça marche')}</h2>
        </div>
        <ol className="etapes-accueil">
          {ETAPES.map((e, i) => (
            <Apparition as="li" key={e.titre} delai={i * 120}>
              <span className="etape-numero">{i + 1}</span>
              <h3>{e.titre}</h3>
              <p>{e.texte}</p>
            </Apparition>
          ))}
        </ol>
      </section>

      <Apparition as="section" id="auteur" className="feuille auteur-carte" aria-labelledby="titre-auteur">
        <PhotoAuteur taille={128} />
        <div>
          <p className="surtitre">{t('Qui est derrière le site')}</p>
          <h2 className="feuille-titre" id="titre-auteur">{AUTEUR.nom}</h2>
          <p>
            {AUTEUR.role}{t('. Ce site est né d’un travail de recherche sur Express et React, puis a été amélioré grâce aux tests réalisés en classe. Retrouvez mes vidéos sur la programmation et le web sous le nom')}{' '}{AUTEUR.marque}.
          </p>
          <div className="auteur-bas">
            <LiensReseaux />
            <Link to="/a-propos" className="lien-fort bouton-fleche">{t('En savoir plus')}{' '}<Icone nom="fleche" taille={14} /></Link>
          </div>
        </div>
      </Apparition>
    </div>
  )
}
