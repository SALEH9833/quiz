import { Link } from 'react-router'
import { AUTEUR, COURRIEL, WHATSAPP } from '../outils/auteur.js'
import { useTitre } from '../hooks/useTitre.js'
import { t } from '../outils/langue.js'

const MISE_A_JOUR = '20 décembre 2026'

function Contact() {
  return (
    <>{t('par e-mail à')}{' '}<a href={COURRIEL.lien}>{COURRIEL.adresse}</a>{t(', par WhatsApp au')}{' '}<a href={WHATSAPP.lien} target="_blank" rel="noopener noreferrer">{WHATSAPP.numero}</a>{t(', ou depuis la page')}{' '}<Link to="/a-propos#contact">{t('À propos')}</Link></>
  )
}

// Ce que le site enregistre, pourquoi, combien de temps, et les droits de chacun
export function Confidentialite() {
  useTitre(t('Politique de confidentialité'))
  return (
    <article className="feuille page-texte">
      <p className="surtitre">{t('Mise à jour le')}{' '}{MISE_A_JOUR}</p>
      <h1 className="feuille-titre">{t('Politique de confidentialité')}</h1>
      <p className="introduction">
        {t('Ce site est édité par')}{' '}{AUTEUR.nom} ({AUTEUR.marque}{t('). Cette page explique quelles données sont enregistrées quand vous l’utilisez, pourquoi, et comment exercer vos droits.')}
      </p>

      <section>
        <h2>{t('Les données enregistrées')}</h2>
        <ul className="liste-puces">
          <li><strong>{t('Votre compte')}</strong>{' '}{t('(si vous en créez un) : adresse e-mail, pseudo, avatar et mot de passe. Le mot de passe est chiffré de façon irréversible (bcrypt) : personne, pas même l’éditeur, ne peut le lire.')}</li>
          <li><strong>{t('Vos parties')}</strong>{' '}{t(': réponses, scores et temps de réponse, pour calculer vos points, les classements et vos statistiques.')}</li>
          <li><strong>{t('Les sessions et examens en classe')}</strong>{' '}{t(': le nom que vous saisissez pour rejoindre, vos réponses, le type d’appareil (téléphone, tablette ou ordinateur) et les signaux de la surveillance (par exemple quand vous quittez la page pendant un examen). Ces informations sont visibles par le professeur qui a créé la session.')}</li>
          <li><strong>{t('Les contenus des professeurs')}</strong>{' '}{t(': quiz, questions et images ajoutés aux questions.')}</li>
        </ul>
        <p>{t('Il est possible de jouer sans compte : dans ce cas, aucune adresse e-mail n’est demandée.')}</p>
      </section>

      <section>
        <h2>{t('Les cookies')}</h2>
        <ul className="liste-puces">
          <li><strong>{t('Cookie de connexion')}</strong>{' '}{t('(nécessaire) : il garde votre session ouverte. Il n’est pas lisible par les scripts de la page et n’est jamais utilisé pour vous suivre sur d’autres sites.')}</li>
          <li><strong>{t('Mesure d’audience')}</strong>{' '}{t(': Cloudflare Web Analytics compte les visites (pages vues, pays, type d’appareil) sans cookie et sans vous identifier.')}</li>
          <li><strong>{t('Publicité')}</strong>{' '}{t(': le site peut afficher des annonces fournies par des partenaires, comme Google. Ces partenaires peuvent utiliser des cookies pour afficher des annonces selon vos visites sur ce site et sur d’autres sites. Quand c’est le cas, votre accord vous est demandé, et vous pouvez gérer les annonces personnalisées de Google sur')}{' '}<a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">{t('adssettings.google.com')}</a>{t('. Aucune annonce n’est affichée pendant les sessions en classe, les examens ni dans l’espace des professeurs.')}</li>
        </ul>
      </section>

      <section>
        <h2>{t('Les services utilisés')}</h2>
        <ul className="liste-puces">
          <li><strong>{t('Render')}</strong>{' '}{t('héberge l’application, et')}{' '}<strong>{t('Neon')}</strong>{' '}{t('la base de données.')}</li>
          <li><strong>{t('Cloudflare')}</strong>{' '}{t('gère le nom de domaine, la protection du site et la mesure d’audience.')}</li>
          <li><strong>{t('Brevo')}</strong>{' '}{t('envoie les e-mails (activation du compte, mot de passe oublié).')}</li>
        </ul>
        <p>{t('Vos données ne sont ni vendues ni louées.')}</p>
      </section>

      <section>
        <h2>{t('Combien de temps')}</h2>
        <p>
          {t('Les données d’un compte sont gardées tant que le compte existe. Si vous demandez sa suppression, votre compte et vos données personnelles sont effacés ; les résultats déjà comptés dans les statistiques d’un quiz peuvent être gardés sans votre nom.')}
        </p>
      </section>

      <section>
        <h2>{t('Vos droits')}</h2>
        <p>
          {t('Conformément à la loi marocaine n° 09-08 relative à la protection des personnes physiques à l’égard du traitement des données à caractère personnel, vous pouvez demander à consulter, corriger ou supprimer vos données, et vous opposer à leur utilisation. Pour cela, écrivez à l’éditeur')}{' '}<Contact />.
        </p>
        <p>
          {t('Les élèves mineurs utilisent le site dans le cadre de leur classe, sous la responsabilité de leur professeur.')}
        </p>
      </section>
    </article>
  )
}

// Les règles d'utilisation du site
export function Conditions() {
  useTitre(t('Conditions d’utilisation'))
  return (
    <article className="feuille page-texte">
      <p className="surtitre">{t('Mise à jour le')}{' '}{MISE_A_JOUR}</p>
      <h1 className="feuille-titre">{t('Conditions d’utilisation')}</h1>
      <p className="introduction">
        {t('En utilisant ce site, vous acceptez les règles ci-dessous. Elles sont là pour que le site reste utile, juste et sûr pour tout le monde.')}
      </p>

      <section>
        <h2>{t('Le service')}</h2>
        <p>
          {t('Le site permet de jouer à des quiz, de suivre ses résultats et, pour les professeurs, de créer des quiz et de les faire passer en classe ou à distance. Il est gratuit et fourni tel quel : l’éditeur fait de son mieux pour qu’il fonctionne en continu, sans pouvoir le garantir.')}
        </p>
      </section>

      <section>
        <h2>{t('Votre compte')}</h2>
        <ul className="liste-puces">
          <li>{t('Vous êtes responsable de votre mot de passe et de ce qui est fait avec votre compte.')}</li>
          <li>{t('Un pseudo ou un avatar choquant, ou l’usurpation de l’identité de quelqu’un, entraîne la suppression du compte.')}</li>
          <li>{t('Un compte professeur est validé par l’administration du site.')}</li>
        </ul>
      </section>

      <section>
        <h2>{t('Les règles du jeu')}</h2>
        <ul className="liste-puces">
          <li>{t('Tricher pendant un examen (aide extérieure, partage des réponses) est interdit ; le professeur voit les signaux de la surveillance.')}</li>
          <li>{t('Tenter de contourner le chrono, le calcul des points ou la sécurité du site est interdit.')}</li>
          <li>{t('Si vous découvrez une faille, signalez-la en privé à l’éditeur : vous aiderez à protéger tout le monde.')}</li>
        </ul>
      </section>

      <section>
        <h2>{t('Les contenus')}</h2>
        <p>
          {t('Les professeurs restent responsables des quiz qu’ils publient. Un quiz publié dans le catalogue est relu avant publication. Il est interdit de publier un contenu illégal, haineux, ou copié sans autorisation. L’éditeur peut retirer un contenu qui ne respecte pas ces règles.')}
        </p>
      </section>

      <section>
        <h2>{t('Contact')}</h2>
        <p>{t('Pour toute question sur ces conditions, écrivez à l’éditeur')}{' '}<Contact />.</p>
      </section>

      <p className="page-texte-bas"><Link to="/confidentialite">{t('Politique de confidentialité')}</Link> · <Link to="/a-propos">{t('À propos')}</Link></p>
    </article>
  )
}
