// Crée les deux clés VAPID des notifications. À lancer une seule fois : npm run cles-notifications -w serveur
// Copiez les deux lignes dans serveur/.env (en local) et dans Environment sur Render. Ne les partagez jamais.
import * as webpush from 'web-push';

const { publicKey, privateKey } = webpush.generateVAPIDKeys();
console.log(`VAPID_PUBLIQUE=${publicKey}`);
console.log(`VAPID_PRIVEE=${privateKey}`);
