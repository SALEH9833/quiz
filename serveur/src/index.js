import { app } from './app.js';
import { config } from './config.js';
import { verifierConnexion } from './db.js';
import { fermerSessionsAbandonnees } from './fonctionnalites/sessions/sessions.depot.js';

try {
  const version = await verifierConnexion();
  
  // ICI : On utilise process.env.PORT en priorité pour Render, sinon config.port, sinon 10000
  const port = process.env.PORT || config.port || 10000;

  app.listen(port, () => {
    console.log(`API sur le port ${port}  (base : migration ${version})`);
  });

  // Toutes les 30 s : les sessions dont le professeur est parti depuis 2 minutes se ferment
  setInterval(() => { fermerSessionsAbandonnees().catch((err) => console.error('Fermeture des sessions :', err.message)); }, 30_000).unref();
} catch (err) {
  console.error('Impossible de se connecter à PostgreSQL :', err.message);
  process.exit(1);
}