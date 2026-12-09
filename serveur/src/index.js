import { app } from './app.js';
import { config } from './config.js';
import { verifierConnexion } from './db.js';

try {
  const version = await verifierConnexion();
  app.listen(config.port, () => {
    console.log(`API sur http://localhost:${config.port}/api/v1  (base : migration ${version})`);
  });
} catch (err) {
  console.error('Impossible de se connecter à PostgreSQL :', err.message);
  process.exit(1);
}