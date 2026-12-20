import { app } from './app.js';
import { config } from './config.js';
import { verifierConnexion } from './db.js';
import { fermerSessionsAbandonnees } from './fonctionnalites/sessions/sessions.depot.js';
import { effacerEssais } from './fonctionnalites/parties/parties.depot.js';

try {
  const version = await verifierConnexion();
  app.listen(config.port, () => {
    console.log(`API sur http://localhost:${config.port}/api/v1  (base : migration ${version})`);
  });
  // Toutes les 30 s : les sessions dont le professeur est parti depuis 2 minutes se ferment
  setInterval(() => { fermerSessionsAbandonnees().catch((err) => console.error('Fermeture des sessions :', err.message)); }, 30_000).unref();
  // Toutes les heures : les parties d'essai des professeurs s'effacent
  setInterval(() => { effacerEssais().catch((err) => console.error('Effacement des essais :', err.message)); }, 3_600_000).unref();
} catch (err) {
  console.error('Impossible de se connecter à PostgreSQL :', err.message);
  process.exit(1);
}