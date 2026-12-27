import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { BadgeNiveau } from '../../composants/BadgeNiveau.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { t } from '../../outils/langue.js'

// Les cours du professeur : brouillons et publiés
export function MesCours() {
  const { donnees, erreur, chargement, recharger } = useApi('/createur/cours')
  return (
    <section>
      <EnTetePage titre={t('Mes cours')} resume={t('Écrivez vos cours, rangez-les dans un module et attachez vos quiz pour que les élèves s’entraînent.')}>
        <Link to="/createur/cours/nouveau" className="bouton bouton-pilule bouton-citron"><Icone nom="plus" taille={16} />{' '}{t('Nouveau cours')}</Link>
      </EnTetePage>
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees?.length === 0 && (
        <EtatVide icone="guide" titre={t('Pas encore de cours')} texte={t('Un cours, c’est votre leçon écrite : titres, listes, exemples de code, et vos quiz pour s’entraîner.')}>
          <Link to="/createur/cours/nouveau" className="bouton bouton-pilule bouton-citron">{t('Écrire mon premier cours')}</Link>
        </EtatVide>
      )}
      {donnees?.length > 0 && (
        <>
          <p className="liste-compte">{pluriel(donnees.filter((c) => c.publie).length, 'cours publié', 'cours publiés')}{' '}{t('sur')}{' '}{donnees.length}</p>
          <ul className="liste-mes-cours">
            {donnees.map((c) => (
              <li key={c.id} className="carte">
                <div>
                  <Link to={`/createur/cours/${c.id}`} className="liste-mes-cours-titre" dir="auto">{c.titre}</Link>
                  <p className="meta" dir="auto">{c.module} · {pluriel(c.nombreQuiz, 'quiz', 'quiz')}{' '}{t('· modifié le')}{' '}{formaterDateCourte(c.modifieLe)}</p>
                </div>
                <BadgeNiveau niveau={c.niveau} />
                <span className={`badge ${c.masque ? 'statut-refuse' : c.publie ? 'statut-publie' : 'statut-brouillon'}`}>
                  {c.masque ? t('Masqué par l’administration') : c.publie ? t('Publié') : t('Brouillon')}
                </span>
                <Link to={`/cours/${c.id}`} className="bouton bouton-secondaire bouton-petit"><Icone nom="surveille" taille={14} />{' '}{t('Voir')}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
