import { Link } from 'react-router'
import { useTitre } from '../hooks/useTitre.js'
import { t } from '../outils/langue.js'

// Ce que la surveillance des examens détecte, ce qu'elle ne peut pas détecter, et comment s'en servir au mieux.
// Une page honnête, pour les professeurs (avant de s'y fier) et pour les élèves (savoir ce qui est observé).
export function Surveillance() {
  useTitre(t('Surveillance des examens : ce qu’elle voit et ses limites'))
  return (
    <article className="feuille page-texte">
      <p className="surtitre">{t('Examens et sessions surveillées · mise à jour le 26 décembre 2026')}</p>
      <h1 className="feuille-titre">{t('La surveillance des examens : ce qu’elle voit, et ses limites')}</h1>
      <p className="introduction">
        {t('Pendant un examen ou une session surveillée, le site observe ce qui se passe dans le navigateur de l’élève. C’est une aide sérieuse contre la triche la plus courante, pas une garantie absolue. Cette page dit exactement ce qui est détecté, ce qui ne peut pas l’être, et ce que le professeur peut faire en plus.')}
      </p>

      <section>
        <h2>{t('Ce qui est détecté')}</h2>
        <ul className="liste-puces">
          <li><strong>{t('Changer d’onglet ou réduire la fenêtre.')}</strong></li>
          <li><strong>{t('Passer dans une autre application ou une autre fenêtre')}</strong>{' '}{t('plus d’une seconde (une fraction de seconde peut venir du système lui-même).')}</li>
          <li><strong>{t('Sortir du plein écran')}</strong>{' '}{t('(touche Échap), quand le plein écran est demandé.')}</li>
          <li><strong>{t('Ouvrir un autre onglet du site')}</strong>{' '}{t('dans le même navigateur.')}</li>
          <li><strong>{t('Recharger ou fermer la page.')}</strong></li>
          <li><strong>{t('Copier')}</strong>{' '}{t('ou ouvrir le menu du clic droit : c’est bloqué et noté, sans exclure l’élève.')}</li>
          <li><strong>{t('Répondre depuis un autre navigateur ou un autre appareil')}</strong>{' '}{t('que celui qui a commencé : le serveur refuse la réponse et exclut l’élève. Ce contrôle ne dépend pas du navigateur de l’élève : il ne peut pas être contourné en bricolant la page.')}</li>
          <li><strong>{t('Le type d’appareil')}</strong>{' '}{t('(ordinateur, tablette, téléphone) : le professeur choisit lesquels sont autorisés.')}</li>
        </ul>
        <p>
          {t('Selon le réglage du professeur, un écart exclut l’élève tout de suite (examen), après un ou deux avertissements, ou prévient seulement le professeur sans arrêter l’élève (session libre). Le professeur voit chaque écart, avec l’heure.')}
        </p>
      </section>

      <section>
        <h2>{t('Ce qui ne peut pas être détecté')}</h2>
        <p>{t('Un site web n’a accès qu’à sa propre page. Il ne voit pas :')}</p>
        <ul className="liste-puces">
          <li><strong>{t('un deuxième appareil')}</strong>{' '}{t('à côté (un téléphone, un autre ordinateur) ;')}</li>
          <li><strong>{t('une autre personne')}</strong>{' '}{t('qui souffle les réponses, ou des notes sur papier ;')}</li>
          <li><strong>{t('une deuxième fenêtre déjà ouverte')}</strong>{' '}{t('sur un autre écran, tant que l’élève ne clique pas dessus ;')}</li>
          <li><strong>{t('une photo de l’écran')}</strong>{' '}{t('prise avec un téléphone ;')}</li>
          <li><strong>{t('les outils installés sur l’ordinateur')}</strong>{' '}{t('(extensions de navigateur, logiciels), ni la webcam ou le micro : le site ne les demande pas et ne filme personne.')}</li>
        </ul>
        <p>
          {t('Un écart détecté n’est pas non plus toujours une triche : une notification du système, une mise en veille ou une batterie vide peuvent faire quitter la page. C’est pour cela que le professeur peut laisser revenir un élève exclu d’une session (il demande une fois à revenir), ou lui donner une nouvelle tentative d’examen.')}
        </p>
      </section>

      <section>
        <h2>{t('Conseils aux professeurs')}</h2>
        <ul className="liste-puces">
          <li>{t('Pour un examen qui compte, faites-le')}{' '}<strong>{t('en salle')}</strong>{' '}{t(': la surveillance du site complète celle de la classe, elle ne la remplace pas.')}</li>
          <li>{t('Gardez le')}{' '}<strong>{t('chrono par question')}</strong>{' '}{t('et l’')}<strong>{t('ordre mélangé')}</strong>{' '}{t(': deux voisins n’ont pas la même question au même moment, et chercher une réponse prend du temps.')}</li>
          <li>{t('Préférez des questions qui demandent de')}{' '}<strong>{t('réfléchir')}</strong>{' '}{t('(calcul, code à compléter, mise en ordre) plutôt que des définitions faciles à chercher.')}</li>
          <li>{t('Choisissez les')}{' '}<strong>{t('appareils autorisés')}</strong>{' '}{t('(par exemple ordinateurs seulement) et un nombre d’avertissements adapté.')}</li>
          <li>{t('Regardez les')}{' '}<strong>{t('écarts dans le suivi')}</strong>{' '}{t('avant de décider : un seul écart d’une seconde n’a pas le même sens que dix.')}</li>
        </ul>
      </section>

      <section>
        <h2>{t('Pour les élèves')}</h2>
        <p>
          {t('Avant de commencer, fermez les autres applications et coupez les notifications. Restez sur la page jusqu’à la fin. Si vous êtes exclu par erreur, prévenez votre professeur : il voit pourquoi, et peut vous laisser revenir ou vous donner une nouvelle tentative. Les informations de surveillance ne sont vues que par le professeur de l’examen (voir la')}{' '}<Link to="/confidentialite">{t('politique de confidentialité')}</Link>).
        </p>
      </section>
      <p className="page-texte-bas"><Link to="/confidentialite">{t('Politique de confidentialité')}</Link> · <Link to="/conditions">{t('Conditions d’utilisation')}</Link></p>
    </article>
  )
}
