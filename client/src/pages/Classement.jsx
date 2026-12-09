import { useApi } from '../hooks/useApi.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { TableauClassement } from '../composants/TableauClassement.jsx'

// BF-P08 : pour chaque joueur, la somme de sa meilleure partie sur chaque quiz publié
export function Classement() {
  const { donnees, erreur, chargement, recharger } = useApi('/classement')
  return (
    <section className="page">
      <h1>Classement général</h1>
      <p className="introduction">Votre meilleur score sur chaque quiz, additionné. Les invités n’y figurent pas.</p>
      {chargement && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees && <TableauClassement lignes={donnees} derniereColonne="quiz" />}
    </section>
  )
}
