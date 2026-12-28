import { Link } from 'react-router'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { exporterQuestions } from '../../outils/importQuestions.js'
import { EXEMPLES, TOUS_LES_EXEMPLES } from '../../outils/exemplesGuide.js'
import { COURS_PRETS, telechargerExempleCours } from '../../outils/exempleCours.js'
import { t } from '../../outils/langue.js'

const FORMATS = [['xlsx', 'Excel'], ['csv', 'CSV'], ['html', 'HTML'], ['json', 'JSON']]

// Le guide du professeur : comment créer chaque type de question, et des exemples à télécharger
// (Excel, CSV, HTML, JSON) qui s'importent tels quels dans un quiz.
const TYPES = [
  {
    type: 'QCM_UNIQUE', titre: t('QCM, une seule bonne réponse'), eleve: t('L’élève choisit une réponse (il peut changer d’avis), puis appuie sur « Valider ».'),
    etapes: [t('Écrivez l’énoncé.'), t('Écrivez de 2 à 6 réponses.'), t('Cochez le rond de la bonne réponse (une seule).')],
    conseils: [t('Pour une question sur du code, ouvrez « Code ou image » et collez le code : il garde sa mise en forme.'), t('Dans un fichier : type « QCM », la lettre de la bonne réponse dans « Bonne(s) réponse(s) » (ex. B).')],
  },
  {
    type: 'QCM_MULTIPLE', titre: t('QCM, plusieurs bonnes réponses'), eleve: t('L’élève coche toutes les réponses qu’il pense justes, puis valide.'),
    etapes: [t('Écrivez l’énoncé.'), t('Écrivez de 2 à 6 réponses.'), t('Cochez toutes les bonnes réponses (au moins 2).')],
    conseils: [t('Les points ne sont donnés que si toutes les bonnes sont cochées et aucune mauvaise.'), t('Dans un fichier : type « QCM multiple », les lettres séparées par une virgule (ex. A,C).')],
  },
  {
    type: 'VRAI_FAUX', titre: t('Vrai ou faux'), eleve: t('L’élève choisit Vrai ou Faux, puis valide.'),
    etapes: [t('Écrivez l’affirmation.'), t('Choisissez la bonne réponse : Vrai ou Faux.')],
    conseils: [t('Écrivez une affirmation claire, pas une question.'), t('Dans un fichier : type « Vrai/Faux », « Vrai » ou « Faux » dans « Bonne(s) réponse(s) ». Pour un quiz en arabe : صحيح et خطأ en réponses A et B, et la lettre de la bonne.')],
  },
  {
    type: 'REPONSE_COURTE', titre: t('Réponse courte'), eleve: t('L’élève tape un mot ou une courte expression.'),
    etapes: [t('Écrivez la question.'), t('Écrivez la réponse attendue.'), t('Ajoutez les variantes acceptées (6 au plus) : orthographes, synonymes.')],
    conseils: [t('Majuscules, accents, espaces en trop, guillemets et ponctuation autour ne comptent pas. En arabe, les voyelles courtes non plus.'), t('Dans un fichier : type « Réponse courte », les variantes dans Réponse A, B, C…')],
  },
  {
    type: 'NUMERIQUE', titre: t('Numérique'), eleve: t('L’élève tape un nombre (virgule ou point, chiffres arabes acceptés).'),
    etapes: [t('Écrivez la question.'), t('Écrivez la valeur attendue.'), t('Indiquez la marge d’erreur (laissez 0 pour la valeur exacte).')],
    conseils: [t('Avec 3,14 et une marge de 0,01, toute réponse de 3,13 à 3,15 est juste.'), t('Dans un fichier : type « Numérique », la valeur dans Réponse A, l’écart dans la colonne « Marge ».')],
  },
  {
    type: 'ORDRE', titre: t('Remettre dans l’ordre'), eleve: t('L’élève reçoit les éléments mélangés et les glisse (ou utilise les flèches) pour les remettre dans l’ordre.'),
    etapes: [t('Écrivez la consigne.'), t('Écrivez les éléments dans le BON ordre, du premier au dernier (2 à 6).'), t('Changez l’ordre avec les flèches si besoin.')],
    conseils: [t('L’élève ne reçoit jamais les éléments déjà rangés.'), t('Juste seulement si tout l’ordre est bon.'), t('Dans un fichier : type « Ordre », les éléments dans Réponse A, B, C… dans le bon ordre.')],
  },
  {
    type: 'TROUS', titre: t('Texte à trous'), eleve: t('L’élève voit le texte avec une case à la place de chaque mot, et les remplit.'),
    etapes: [t('Écrivez le texte entier.'), t('Mettez chaque mot à trouver entre crochets : HTTPS utilise le port [443].'), t('Plusieurs mots acceptés pour un trou : séparez-les par une barre, [Context|Contexte].')],
    conseils: [t('De 1 à 6 trous. Juste si tous les trous sont bons.'), t('Dans un fichier : type « Texte à trous », le texte avec ses crochets dans la colonne Question, rien dans les réponses.')],
  },
  {
    type: 'SONDAGE', titre: t('Sondage (hors score)'), eleve: t('L’élève donne son avis en choisissant une réponse, puis valide.'),
    etapes: [t('Écrivez la question.'), t('Écrivez de 2 à 6 choix (aucun à cocher).')],
    conseils: [t('0 point, et la question ne compte pas dans le total : un quiz de 10 questions avec 2 sondages est noté sur 8.'), t('En session, la classe voit la répartition des votes.'), t('Dans un fichier : type « Sondage », les choix dans Réponse A, B…')],
  },
]

function Telechargements({ titre, questions }) {
  return (
    <div className="guide-telechargements" role="group" aria-label={t('Exemples à télécharger : {titre}', { titre })}>
      <span><Icone nom="telecharger" taille={16} />{' '}{t('Exemple à télécharger :')}</span>
      {FORMATS.map(([format, libelle]) => (
        <button key={format} type="button" className="bouton bouton-secondaire bouton-petit"
          onClick={() => exporterQuestions(`Exemple ${titre}`, questions, format)}>
          {libelle}
        </button>
      ))}
    </div>
  )
}

export function Guide() {
  return (
    <section className="page-guide">
      <EnTetePage surTitre={t('Aide')} titre={t('Guide du professeur')}
        resume={t('Comment créer chaque type de question, et des exemples prêts à importer pour voir comment ça se passe.')} />

      <article className="carte guide-intro">
        <h2>{t('Créer une question, en 4 étapes')}</h2>
        <ol>
          <li>{t('Menu')}{' '}<Link to="/createur/nouveau">{t('Nouveau quiz')}</Link>{' '}{t(': titre, catégorie, niveau, puis « Créer et ajouter des questions ».')}</li>
          <li>{t('« Ajouter une question », puis choisissez le')}{' '}<strong>{t('type')}</strong>{' '}{t('en haut du formulaire.')}</li>
          <li>{t('Remplissez l’énoncé et les réponses selon le type (voir plus bas), le temps (30 s par défaut) et, si vous voulez, une explication, du code ou une image.')}</li>
          <li>{t('« Enregistrer la question ». Un brouillon reste privé et sert déjà en classe (sessions, devoirs) ; avec au moins 5 questions, « Publier » le rend public tout de suite, après une vérification automatique.')}</li>
        </ol>
        <p>{t('Plus rapide : préparez vos questions dans Excel (ou CSV, HTML, JSON) puis, dans le quiz, « Importer ». Chaque exemple ci-dessous se télécharge dans les 4 formats et s’importe tel quel.')}</p>
        <Telechargements titre={t('tous les types')} questions={TOUS_LES_EXEMPLES} />
        <nav className="guide-sommaire" aria-label={t('Types de question')}>
          {TYPES.map((ty) => <a key={ty.type} href={`#guide-${ty.type}`}>{ty.titre}</a>)}
          <a href="#guide-cours">{t('Écrire un cours en chapitres')}</a>
        </nav>
      </article>

      {TYPES.map((ty) => (
        <article key={ty.type} id={`guide-${ty.type}`} className="carte guide-type">
          <h2>{ty.titre}</h2>
          <p className="guide-eleve"><Icone nom="utilisateur" taille={16} /> {ty.eleve}</p>
          <div className="guide-colonnes">
            <div>
              <h3>{t('Dans votre compte')}</h3>
              <ol>{ty.etapes.map((e) => <li key={e}>{e}</li>)}</ol>
            </div>
            <div>
              <h3>{t('Bon à savoir')}</h3>
              <ul>{ty.conseils.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          </div>
          <Telechargements titre={ty.titre} questions={EXEMPLES[ty.type]} />
        </article>
      ))}

      <article id="guide-cours" className="carte guide-intro">
        <h2>{t('Écrire un cours en chapitres')}</h2>
        <ol>
          <li>{t('Menu')}{' '}<Link to="/createur/cours">{t('Mes cours')}</Link>{t(', « Nouveau cours » : titre,')}{' '}<strong>{t('domaine')}</strong>{' '}{t('(le grand thème : Programmation, Réseaux…),')}{' '}<strong>{t('module')}</strong>{' '}{t('(JavaScript, Python…) et niveau.')}</li>
          <li>{t('Écrivez une courte introduction, puis « Ajouter un chapitre » autant de fois que nécessaire (30 au plus). Rangez-les du plus facile au plus difficile : chaque chapitre a son niveau.')}</li>
          <li>{t('Pour chaque chapitre, choisissez si vous voulez un')}{' '}<strong>{t('mini-quiz')}</strong>{' '}{t(': un de vos quiz publics, que l’élève lance à la fin du chapitre.')}</li>
          <li>{t('« Publier ». L’élève voit le parcours par niveau, lit un chapitre à la fois et reprend là où il s’était arrêté.')}</li>
        </ol>
        <h3>{t('Importer un cours déjà écrit')}</h3>
        <p>
          {t('Dans le cours, « Importer un cours » accepte un PDF, un texte (.txt, .md), une page HTML, ou un texte collé. Chaque grand titre devient un chapitre (« # Titre » dans un texte, titre principal en HTML, ligne en gros caractères dans un PDF, ou « Chapitre 2 : … »). Ce qui vient avant devient l’introduction. Vérifiez ensuite les titres et les niveaux proposés.')}
        </p>
        <h3>{t('Exercices, solutions et remarques')}</h3>
        <p>{t('Dans le texte d’un chapitre, entourez un bloc de deux lignes :')}{' '}<code>:::exercice</code>{' '}{t('au début et')}{' '}<code>:::</code>{' '}{t('à la fin. Pareil avec')}{' '}<code>:::solution</code>{' '}{t('(cachée, l’élève la déplie),')}{' '}<code>:::astuce</code>{' '}{t('et')}{' '}<code>:::attention</code>.</p>
        <h3>{t('Petits tests après chaque partie (comme sur W3Schools)')}</h3>
        <p>
          {t('L’élève lit une partie, puis fait tout de suite un petit test corrigé sur place. Dans un chapitre, les boutons « Test à choix » et « Test à compléter » insèrent un bloc')}{' '}<code>:::question</code>{' '}{t(': la question sur la première ligne, puis les réponses')}
          <code>- [x]</code>{' '}{t('(juste) et')}{' '}<code>- [ ]</code>{' '}{t('(fausse), ou une ligne avec des trous')}{' '}<code>[[réponse]]</code>{' '}{t('(variantes séparées par |). Une ligne')}{' '}<code>--- explication</code>{' '}{t('ajoute l’explication montrée après la bonne réponse. Le chapitre affiche « 2 / 3 tests réussis ».')}
        </p>
        <h3>{t('Terminaux d’entraînement')}</h3>
        <p>
          {t('Dans un chapitre, les boutons « Ajouter un terminal » insèrent un bloc')}{' '}<code>:::terminal js</code>{' '}{t('(ou')}{' '}<code>python</code>, <code>sql</code>, <code>html</code>{t(') : l’élève modifie le code et l’exécute dans son navigateur, sans rien installer. Sous le code, une ligne')}{' '}<code>--- attendu</code>{' '}{t('suivie du résultat attendu affiche « Bravo » quand l’élève y arrive. En SQL, une ligne')}{' '}<code>--- base</code>{' '}{t('suivie de CREATE TABLE et INSERT crée les tables (cachées) avant chaque exécution. Le code tourne isolé : il n’a accès ni à la page, ni au compte de l’élève, et il est arrêté au bout de 10 secondes.')}
        </p>
        <h3>{t('Cours prêts à importer')}</h3>
        <p>
          {t('Sept cours complets, rangés en chapitres du plus facile au plus difficile, avec exercices, solutions, terminaux et un petit test après chaque partie. Téléchargez-en un, puis dans un nouveau cours : « Importer un cours ». Le titre, le résumé, le domaine, le module et les niveaux se remplissent tout seuls. Ajoutez vos mini-quiz, relisez, publiez.')}
        </p>
        <ul className="liste-cours-prets">
          {COURS_PRETS.map((c) => (
            <li key={c.fichier}><a href={`/exemples/cours/${c.fichier}`} download><Icone nom="telecharger" taille={14} /> {c.titre}</a> <small>({c.domaine})</small></li>
          ))}
        </ul>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={telechargerExempleCours}>
          <Icone nom="telecharger" taille={16} />{' '}{t('Télécharger un exemple de cours en chapitres')}
        </button>
      </article>

      <article className="carte guide-intro" id="guide-surveillance">
        <h2>{t('Examens et sessions surveillées')}</h2>
        <ul>
          <li>{t('Menu')}{' '}<Link to="/createur/examens">{t('Examens')}</Link>{' '}{t(': un quiz privé, passé en plein écran. Au premier écart (autre onglet, autre application, sortie du plein écran), l’élève est exclu ; vous pouvez lui donner une nouvelle tentative.')}</li>
          <li>{t('Pour une session en direct, choisissez l’anti-triche : alertes seulement, ou exclusion après 0, 1 ou 2 avertissements.')}</li>
          <li>{t('Le site ne voit pas un téléphone posé à côté, un deuxième ordinateur ni une personne qui souffle : pour un examen qui compte, gardez une surveillance en salle.')}</li>
        </ul>
        <p><Link to="/surveillance-des-examens">{t('Tout ce que la surveillance voit, et ses limites')}</Link></p>
      </article>

      <article className="carte guide-intro">
        <h2>{t('Tester un exemple')}</h2>
        <ol>
          <li>{t('Téléchargez un exemple (le format que vous préférez).')}</li>
          <li>{t('Ouvrez un quiz en brouillon, « Importer », choisissez le fichier : le tableau montre les questions prêtes et les lignes à corriger.')}</li>
          <li>{t('« Importer », puis lancez une session en direct avec ce quiz pour le voir côté élève (rejoignez avec votre téléphone).')}</li>
        </ol>
      </article>
    </section>
  )
}
