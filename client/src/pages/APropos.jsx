import { Link } from 'react-router'
import { Icone } from '../composants/Icone.jsx'
import { IconeReseau, LiensReseaux, PhotoAuteur } from '../composants/Reseaux.jsx'
import { AUTEUR, COURRIEL, WHATSAPP } from '../outils/auteur.js'
import { useTitre } from '../hooks/useTitre.js'

// Qui est derrière le site, pourquoi il existe, et comment nous contacter
export function APropos() {
  useTitre('À propos')
  return (
    <article className="feuille page-texte">
      <header className="auteur-entete">
        <PhotoAuteur taille={168} />
        <div>
          <p className="surtitre">À propos</p>
          <h1 className="feuille-titre">{AUTEUR.nom}</h1>
          <p className="auteur-marque">{AUTEUR.marque}</p>
          <p className="introduction">{AUTEUR.role}.</p>
          <LiensReseaux />
        </div>
      </header>

      <section>
        <h2>Pourquoi ce site</h2>
        <p>
          Ce site est né d’un travail de recherche sur Express et React mené en Bachelor ISIR à l’{AUTEUR.ecole}, avec M. Bayar.
          Après l’exposé et le projet de groupe, j’ai voulu mettre ces connaissances en pratique sur une vraie application,
          utile en classe : un outil de quiz que les professeurs peuvent utiliser avec leurs élèves, et que chacun peut
          utiliser pour réviser.
        </p>
        <p>
          L’application a été testée en conditions réelles avec des camarades, et chaque remarque faite pendant ces tests
          est devenue une amélioration : le déroulé piloté par le professeur, les cartes des élèves, les quiz en arabe,
          l’import de questions depuis Excel, et bien d’autres.
        </p>
      </section>

      <section>
        <h2>Ce que je fais</h2>
        <p>
          Sous le nom {AUTEUR.marque}, je publie des vidéos courtes sur la programmation, le développement web et les
          mathématiques, sur TikTok, Instagram, YouTube Shorts et Facebook. Je me forme aussi à la cybersécurité, avec
          l’objectif de devenir pentesteur : c’est pour cela que la sécurité a une place importante dans ce site
          (mots de passe protégés, contrôle des accès, tests automatisés à chaque modification).
        </p>
      </section>

      <section>
        <h2>Comment le site est construit</h2>
        <ul className="liste-puces">
          <li><strong>Interface :</strong> React, avec React Router.</li>
          <li><strong>Serveur :</strong> Node.js et Express, une API organisée par fonctionnalité.</li>
          <li><strong>Base de données :</strong> PostgreSQL.</li>
          <li><strong>Qualité :</strong> plus de 280 tests automatisés et une analyse de sécurité à chaque modification.</li>
        </ul>
      </section>

      <section id="contact" className="bloc-contact">
        <h2>Me contacter</h2>
        <p>Une question, une remarque, une idée pour le site, ou l’envie de l’utiliser avec votre classe ? Écrivez-moi.</p>
        <div className="contact-actions">
          <a className="bouton bouton-pilule bouton-citron" href={COURRIEL.lien}>
            <Icone nom="courriel" taille={18} /> {COURRIEL.adresse}
          </a>
          <a className="bouton bouton-pilule bouton-secondaire" href={WHATSAPP.lien} target="_blank" rel="noopener noreferrer">
            <IconeReseau nom="whatsapp" taille={18} /> WhatsApp : {WHATSAPP.numero}
          </a>
        </div>
        <LiensReseaux avecCompte />
        <p className="aide">
          Vous avez trouvé une faille de sécurité ? Merci de la signaler en privé, par message, plutôt que publiquement.
        </p>
      </section>

      <p className="page-texte-bas">
        <Link to="/confidentialite">Politique de confidentialité</Link> · <Link to="/conditions">Conditions d’utilisation</Link> · <Link to="/"><Icone nom="accueil" taille={14} /> Accueil</Link>
      </p>
    </article>
  )
}
