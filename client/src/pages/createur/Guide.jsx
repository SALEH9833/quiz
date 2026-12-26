import { Link } from 'react-router'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { exporterQuestions } from '../../outils/importQuestions.js'
import { EXEMPLES, TOUS_LES_EXEMPLES } from '../../outils/exemplesGuide.js'
import { COURS_PRETS, telechargerExempleCours } from '../../outils/exempleCours.js'

const FORMATS = [['xlsx', 'Excel'], ['csv', 'CSV'], ['html', 'HTML'], ['json', 'JSON']]

// Le guide du professeur : comment créer chaque type de question, et des exemples à télécharger
// (Excel, CSV, HTML, JSON) qui s'importent tels quels dans un quiz.
const TYPES = [
  {
    type: 'QCM_UNIQUE', titre: 'QCM, une seule bonne réponse', eleve: 'L’élève choisit une réponse (il peut changer d’avis), puis appuie sur « Valider ».',
    etapes: ['Écrivez l’énoncé.', 'Écrivez de 2 à 6 réponses.', 'Cochez le rond de la bonne réponse (une seule).'],
    conseils: ['Pour une question sur du code, ouvrez « Code ou image » et collez le code : il garde sa mise en forme.', 'Dans un fichier : type « QCM », la lettre de la bonne réponse dans « Bonne(s) réponse(s) » (ex. B).'],
  },
  {
    type: 'QCM_MULTIPLE', titre: 'QCM, plusieurs bonnes réponses', eleve: 'L’élève coche toutes les réponses qu’il pense justes, puis valide.',
    etapes: ['Écrivez l’énoncé.', 'Écrivez de 2 à 6 réponses.', 'Cochez toutes les bonnes réponses (au moins 2).'],
    conseils: ['Les points ne sont donnés que si toutes les bonnes sont cochées et aucune mauvaise.', 'Dans un fichier : type « QCM multiple », les lettres séparées par une virgule (ex. A,C).'],
  },
  {
    type: 'VRAI_FAUX', titre: 'Vrai ou faux', eleve: 'L’élève choisit Vrai ou Faux, puis valide.',
    etapes: ['Écrivez l’affirmation.', 'Choisissez la bonne réponse : Vrai ou Faux.'],
    conseils: ['Écrivez une affirmation claire, pas une question.', 'Dans un fichier : type « Vrai/Faux », « Vrai » ou « Faux » dans « Bonne(s) réponse(s) ». Pour un quiz en arabe : صحيح et خطأ en réponses A et B, et la lettre de la bonne.'],
  },
  {
    type: 'REPONSE_COURTE', titre: 'Réponse courte', eleve: 'L’élève tape un mot ou une courte expression.',
    etapes: ['Écrivez la question.', 'Écrivez la réponse attendue.', 'Ajoutez les variantes acceptées (6 au plus) : orthographes, synonymes.'],
    conseils: ['Majuscules, accents, espaces en trop, guillemets et ponctuation autour ne comptent pas. En arabe, les voyelles courtes non plus.', 'Dans un fichier : type « Réponse courte », les variantes dans Réponse A, B, C…'],
  },
  {
    type: 'NUMERIQUE', titre: 'Numérique', eleve: 'L’élève tape un nombre (virgule ou point, chiffres arabes acceptés).',
    etapes: ['Écrivez la question.', 'Écrivez la valeur attendue.', 'Indiquez la marge d’erreur (laissez 0 pour la valeur exacte).'],
    conseils: ['Avec 3,14 et une marge de 0,01, toute réponse de 3,13 à 3,15 est juste.', 'Dans un fichier : type « Numérique », la valeur dans Réponse A, l’écart dans la colonne « Marge ».'],
  },
  {
    type: 'ORDRE', titre: 'Remettre dans l’ordre', eleve: 'L’élève reçoit les éléments mélangés et les glisse (ou utilise les flèches) pour les remettre dans l’ordre.',
    etapes: ['Écrivez la consigne.', 'Écrivez les éléments dans le BON ordre, du premier au dernier (2 à 6).', 'Changez l’ordre avec les flèches si besoin.'],
    conseils: ['L’élève ne reçoit jamais les éléments déjà rangés.', 'Juste seulement si tout l’ordre est bon.', 'Dans un fichier : type « Ordre », les éléments dans Réponse A, B, C… dans le bon ordre.'],
  },
  {
    type: 'TROUS', titre: 'Texte à trous', eleve: 'L’élève voit le texte avec une case à la place de chaque mot, et les remplit.',
    etapes: ['Écrivez le texte entier.', 'Mettez chaque mot à trouver entre crochets : HTTPS utilise le port [443].', 'Plusieurs mots acceptés pour un trou : séparez-les par une barre, [Context|Contexte].'],
    conseils: ['De 1 à 6 trous. Juste si tous les trous sont bons.', 'Dans un fichier : type « Texte à trous », le texte avec ses crochets dans la colonne Question, rien dans les réponses.'],
  },
  {
    type: 'SONDAGE', titre: 'Sondage (hors score)', eleve: 'L’élève donne son avis en choisissant une réponse, puis valide.',
    etapes: ['Écrivez la question.', 'Écrivez de 2 à 6 choix (aucun à cocher).'],
    conseils: ['0 point, et la question ne compte pas dans le total : un quiz de 10 questions avec 2 sondages est noté sur 8.', 'En session, la classe voit la répartition des votes.', 'Dans un fichier : type « Sondage », les choix dans Réponse A, B…'],
  },
]

function Telechargements({ titre, questions }) {
  return (
    <div className="guide-telechargements" role="group" aria-label={`Exemples à télécharger : ${titre}`}>
      <span><Icone nom="telecharger" taille={16} /> Exemple à télécharger :</span>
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
      <EnTetePage surTitre="Aide" titre="Guide du professeur"
        resume="Comment créer chaque type de question, et des exemples prêts à importer pour voir comment ça se passe." />

      <article className="carte guide-intro">
        <h2>Créer une question, en 4 étapes</h2>
        <ol>
          <li>Menu <Link to="/createur/nouveau">Nouveau quiz</Link> : titre, catégorie, niveau, puis « Créer et ajouter des questions ».</li>
          <li>« Ajouter une question », puis choisissez le <strong>type</strong> en haut du formulaire.</li>
          <li>Remplissez l’énoncé et les réponses selon le type (voir plus bas), le temps (30 s par défaut) et, si vous voulez, une explication, du code ou une image.</li>
          <li>« Enregistrer la question ». Un brouillon reste privé et sert déjà en classe (sessions, devoirs) ; avec au moins 5 questions, « Publier » le rend public tout de suite, après une vérification automatique.</li>
        </ol>
        <p>Plus rapide : préparez vos questions dans Excel (ou CSV, HTML, JSON) puis, dans le quiz, « Importer ». Chaque exemple ci-dessous se télécharge dans les 4 formats et s’importe tel quel.</p>
        <Telechargements titre="tous les types" questions={TOUS_LES_EXEMPLES} />
        <nav className="guide-sommaire" aria-label="Types de question">
          {TYPES.map((t) => <a key={t.type} href={`#guide-${t.type}`}>{t.titre}</a>)}
          <a href="#guide-cours">Écrire un cours en chapitres</a>
        </nav>
      </article>

      {TYPES.map((t) => (
        <article key={t.type} id={`guide-${t.type}`} className="carte guide-type">
          <h2>{t.titre}</h2>
          <p className="guide-eleve"><Icone nom="utilisateur" taille={16} /> {t.eleve}</p>
          <div className="guide-colonnes">
            <div>
              <h3>Dans votre compte</h3>
              <ol>{t.etapes.map((e) => <li key={e}>{e}</li>)}</ol>
            </div>
            <div>
              <h3>Bon à savoir</h3>
              <ul>{t.conseils.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          </div>
          <Telechargements titre={t.titre} questions={EXEMPLES[t.type]} />
        </article>
      ))}

      <article id="guide-cours" className="carte guide-intro">
        <h2>Écrire un cours en chapitres</h2>
        <ol>
          <li>Menu <Link to="/createur/cours">Mes cours</Link>, « Nouveau cours » : titre, <strong>domaine</strong> (le grand thème : Programmation, Réseaux…), <strong>module</strong> (JavaScript, Python…) et niveau.</li>
          <li>Écrivez une courte introduction, puis « Ajouter un chapitre » autant de fois que nécessaire (30 au plus). Rangez-les du plus facile au plus difficile : chaque chapitre a son niveau.</li>
          <li>Pour chaque chapitre, choisissez si vous voulez un <strong>mini-quiz</strong> : un de vos quiz publics, que l’élève lance à la fin du chapitre.</li>
          <li>« Publier ». L’élève voit le parcours par niveau, lit un chapitre à la fois et reprend là où il s’était arrêté.</li>
        </ol>
        <h3>Importer un cours déjà écrit</h3>
        <p>
          Dans le cours, « Importer un cours » accepte un PDF, un texte (.txt, .md), une page HTML, ou un texte collé.
          Chaque grand titre devient un chapitre (« # Titre » dans un texte, titre principal en HTML, ligne en gros caractères dans un PDF,
          ou « Chapitre 2 : … »). Ce qui vient avant devient l’introduction. Vérifiez ensuite les titres et les niveaux proposés.
        </p>
        <h3>Exercices, solutions et remarques</h3>
        <p>Dans le texte d’un chapitre, entourez un bloc de deux lignes : <code>:::exercice</code> au début et <code>:::</code> à la fin. Pareil avec <code>:::solution</code> (cachée, l’élève la déplie), <code>:::astuce</code> et <code>:::attention</code>.</p>
        <h3>Petits tests après chaque partie (comme sur W3Schools)</h3>
        <p>
          L’élève lit une partie, puis fait tout de suite un petit test corrigé sur place. Dans un chapitre, les boutons « Test à choix » et
          « Test à compléter » insèrent un bloc <code>:::question</code> : la question sur la première ligne, puis les réponses
          <code>- [x]</code> (juste) et <code>- [ ]</code> (fausse), ou une ligne avec des trous <code>[[réponse]]</code> (variantes séparées par |).
          Une ligne <code>--- explication</code> ajoute l’explication montrée après la bonne réponse. Le chapitre affiche « 2 / 3 tests réussis ».
        </p>
        <h3>Terminaux d’entraînement</h3>
        <p>
          Dans un chapitre, les boutons « Ajouter un terminal » insèrent un bloc <code>:::terminal js</code> (ou <code>python</code>, <code>sql</code>, <code>html</code>) :
          l’élève modifie le code et l’exécute dans son navigateur, sans rien installer. Sous le code, une ligne <code>--- attendu</code> suivie du
          résultat attendu affiche « Bravo » quand l’élève y arrive. En SQL, une ligne <code>--- base</code> suivie de CREATE TABLE et INSERT crée les
          tables (cachées) avant chaque exécution. Le code tourne isolé : il n’a accès ni à la page, ni au compte de l’élève, et il est arrêté au bout de 10 secondes.
        </p>
        <h3>Cours prêts à importer</h3>
        <p>
          Sept cours complets, rangés en chapitres du plus facile au plus difficile, avec exercices, solutions, terminaux et un petit test après chaque partie.
          Téléchargez-en un, puis dans un nouveau cours : « Importer un cours ». Le titre, le résumé, le domaine, le module et les niveaux se remplissent tout seuls.
          Ajoutez vos mini-quiz, relisez, publiez.
        </p>
        <ul className="liste-cours-prets">
          {COURS_PRETS.map((c) => (
            <li key={c.fichier}><a href={`/exemples/cours/${c.fichier}`} download><Icone nom="telecharger" taille={14} /> {c.titre}</a> <small>({c.domaine})</small></li>
          ))}
        </ul>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={telechargerExempleCours}>
          <Icone nom="telecharger" taille={16} /> Télécharger un exemple de cours en chapitres
        </button>
      </article>

      <article className="carte guide-intro" id="guide-surveillance">
        <h2>Examens et sessions surveillées</h2>
        <ul>
          <li>Menu <Link to="/createur/examens">Examens</Link> : un quiz privé, passé en plein écran. Au premier écart (autre onglet, autre application, sortie du plein écran), l’élève est exclu ; vous pouvez lui donner une nouvelle tentative.</li>
          <li>Pour une session en direct, choisissez l’anti-triche : alertes seulement, ou exclusion après 0, 1 ou 2 avertissements.</li>
          <li>Le site ne voit pas un téléphone posé à côté, un deuxième ordinateur ni une personne qui souffle : pour un examen qui compte, gardez une surveillance en salle.</li>
        </ul>
        <p><Link to="/surveillance-des-examens">Tout ce que la surveillance voit, et ses limites</Link></p>
      </article>

      <article className="carte guide-intro">
        <h2>Tester un exemple</h2>
        <ol>
          <li>Téléchargez un exemple (le format que vous préférez).</li>
          <li>Ouvrez un quiz en brouillon, « Importer », choisissez le fichier : le tableau montre les questions prêtes et les lignes à corriger.</li>
          <li>« Importer », puis lancez une session en direct avec ce quiz pour le voir côté élève (rejoignez avec votre téléphone).</li>
        </ol>
      </article>
    </section>
  )
}
