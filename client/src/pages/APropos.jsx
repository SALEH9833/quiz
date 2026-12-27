import { Link } from 'react-router'
import { Icone } from '../composants/Icone.jsx'
import { IconeReseau, LiensReseaux, PhotoAuteur } from '../composants/Reseaux.jsx'
import { AUTEUR, COURRIEL, WHATSAPP } from '../outils/auteur.js'
import { useTitre } from '../hooks/useTitre.js'
import { t } from '../outils/langue.js'

// Qui est derrière le site, pourquoi il existe, et comment nous contacter
export function APropos() {
  useTitre(t('À propos'))
  return (
    <article className="feuille page-texte">
      <header className="auteur-entete">
        <PhotoAuteur taille={168} />
        <div>
          <p className="surtitre">{t('À propos')}</p>
          <h1 className="feuille-titre">{AUTEUR.nom}</h1>
          <p className="auteur-marque">{AUTEUR.marque}</p>
          <p className="introduction">{AUTEUR.role}.</p>
          <LiensReseaux />
        </div>
      </header>

      <section>
        <h2>{t('Pourquoi ce site')}</h2>
        <p>
          {t('Ce site est né d’un travail de recherche sur Express et React mené en Bachelor ISIR à l’')}{AUTEUR.ecole}{t(', avec M. Bayar. Après l’exposé et le projet de groupe, j’ai voulu mettre ces connaissances en pratique sur une vraie application, utile en classe : un outil de quiz que les professeurs peuvent utiliser avec leurs élèves, et que chacun peut utiliser pour réviser.')}
        </p>
        <p>
          {t('L’application a été testée en conditions réelles avec des camarades, et chaque remarque faite pendant ces tests est devenue une amélioration : le déroulé piloté par le professeur, les cartes des élèves, les quiz en arabe, l’import de questions depuis Excel, et bien d’autres.')}
        </p>
      </section>

      <section>
        <h2>{t('Ce que je fais')}</h2>
        <p>
          {t('Sous le nom')}{' '}{AUTEUR.marque}{t(', je publie des vidéos courtes sur la programmation, le développement web et les mathématiques, sur TikTok, Instagram, YouTube Shorts et Facebook. Je me forme aussi à la cybersécurité, avec l’objectif de devenir pentesteur : c’est pour cela que la sécurité a une place importante dans ce site (mots de passe protégés, contrôle des accès, tests automatisés à chaque modification).')}
        </p>
      </section>

      <section>
        <h2>{t('Comment le site est construit')}</h2>
        <ul className="liste-puces">
          <li><strong>{t('Interface :')}</strong>{' '}{t('React, avec React Router.')}</li>
          <li><strong>{t('Serveur :')}</strong>{' '}{t('Node.js et Express, une API organisée par fonctionnalité.')}</li>
          <li><strong>{t('Base de données :')}</strong>{' '}{t('PostgreSQL.')}</li>
          <li><strong>{t('Qualité :')}</strong>{' '}{t('plus de 280 tests automatisés et une analyse de sécurité à chaque modification.')}</li>
        </ul>
      </section>

      <section id="contact" className="bloc-contact">
        <h2>{t('Me contacter')}</h2>
        <p>{t('Une question, une remarque, une idée pour le site, ou l’envie de l’utiliser avec votre classe ? Écrivez-moi.')}</p>
        <div className="contact-actions">
          <a className="bouton bouton-pilule bouton-citron" href={COURRIEL.lien}>
            <Icone nom="courriel" taille={18} /> {COURRIEL.adresse}
          </a>
          <a className="bouton bouton-pilule bouton-secondaire" href={WHATSAPP.lien} target="_blank" rel="noopener noreferrer">
            <IconeReseau nom="whatsapp" taille={18} />{' '}{t('WhatsApp :')}{' '}{WHATSAPP.numero}
          </a>
        </div>
        <LiensReseaux avecCompte />
        <p className="aide">
          {t('Vous avez trouvé une faille de sécurité ? Merci de la signaler en privé, par message, plutôt que publiquement.')}
        </p>
      </section>

      <p className="page-texte-bas">
        <Link to="/confidentialite">{t('Politique de confidentialité')}</Link> · <Link to="/conditions">{t('Conditions d’utilisation')}</Link> · <Link to="/"><Icone nom="accueil" taille={14} />{' '}{t('Accueil')}</Link>
      </p>
    </article>
  )
}
