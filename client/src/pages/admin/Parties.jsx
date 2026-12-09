import { useSearchParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDate, formaterDuree } from '../../outils/format.js'

// BF-A06 : retirer (ou réintégrer) un score frauduleux du classement
export function Parties() {
  const [url, setUrl] = useSearchParams()
  const quizId = url.get('quiz') ?? ''
  const publies = useApi('/admin/quiz?statut=PUBLIE')
  const liste = useApi(quizId ? `/admin/parties?quizId=${quizId}` : null)
  const action = useEnvoi()

  function basculer(p) {
    const retirer = !p.retireeDuClassement
    if (retirer && !window.confirm(`Retirer le score de ${p.joueur} (${p.score} points) du classement ?`)) return
    action.envoyer(() => api.patch(`/admin/parties/${p.id}`, { retireeDuClassement: retirer })).then(liste.recharger).catch(() => {})
  }

  return (
    <>
      <p className="introduction">Un score impossible (trop rapide, trop parfait) ? Retirez-le du classement : la partie reste dans l’historique du joueur.</p>
      <div className="filtres">
        <div className="champ champ-large">
          <label htmlFor="choix-quiz">Quiz publié</label>
          <select id="choix-quiz" value={quizId} onChange={(e) => setUrl(e.target.value ? { quiz: e.target.value } : {})}>
            <option value="">Choisir un quiz…</option>
            {publies.donnees?.map((q) => <option key={q.id} value={q.id}>{q.titre}</option>)}
          </select>
        </div>
      </div>

      <MessageErreur erreur={action.erreur ?? liste.erreur ?? publies.erreur} />
      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees?.parties.length === 0 && <p className="vide">Aucune partie terminée pour ce quiz.</p>}
      {liste.donnees?.parties.length > 0 && (
        <div className="defilement">
          <table className="tableau">
            <thead>
              <tr>
                <th scope="col">Joueur</th><th scope="col" className="nombre">Score</th><th scope="col" className="nombre">Durée</th>
                <th scope="col">Date</th><th scope="col">Classement</th>
              </tr>
            </thead>
            <tbody>
              {liste.donnees.parties.map((p) => (
                <tr key={p.id} className={p.retireeDuClassement ? 'inactif' : ''}>
                  <td>{p.joueur}</td>
                  <td className="nombre">{p.score}</td>
                  <td className="nombre">{formaterDuree(p.dureeSecondes)}</td>
                  <td>{formaterDate(p.termineeLe)}</td>
                  <td>
                    {p.invite ? <span className="aide">Invité : jamais classé</span> : (
                      <button type="button" className={`bouton bouton-lien${p.retireeDuClassement ? '' : ' danger'}`} disabled={action.envoi} onClick={() => basculer(p)}>
                        {p.retireeDuClassement ? 'Réintégrer' : 'Retirer'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
