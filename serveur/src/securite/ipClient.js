// La vraie adresse IP du visiteur, en ligne.
// Sans Cloudflare : Render (le proxy juste devant le serveur) l'ajoute à X-Forwarded-For.
// Avec Cloudflare (nuage orange) : la connexion vers Render vient d'un serveur de Cloudflare, et c'est
// Cloudflare qui a noté l'adresse du visiteur dans X-Forwarded-For. On fait donc confiance au premier
// proxy (Render) et, ensuite, SEULEMENT aux adresses de Cloudflare : quelqu'un qui contacte Render
// directement avec un faux X-Forwarded-For ne peut pas se faire passer pour un autre.
import { BlockList, isIP } from 'node:net';

// Les plages d'adresses de Cloudflare (https://www.cloudflare.com/ips/), décembre 2026
const CLOUDFLARE_V4 = [
  '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18',
  '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
  '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
];
const CLOUDFLARE_V6 = ['2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32'];

const cloudflare = new BlockList();
for (const plage of CLOUDFLARE_V4) { const [a, n] = plage.split('/'); cloudflare.addSubnet(a, Number(n), 'ipv4'); }
for (const plage of CLOUDFLARE_V6) { const [a, n] = plage.split('/'); cloudflare.addSubnet(a, Number(n), 'ipv6'); }

export function estCloudflare(adresse) {
  const ip = String(adresse ?? '').replace(/^::ffff:/, '');    // IPv4 écrite à la façon IPv6
  const version = isIP(ip);
  if (!version) return false;
  return cloudflare.check(ip, version === 4 ? 'ipv4' : 'ipv6');
}

// Pour app.set('trust proxy', …) : i = 0 est le proxy de Render (toujours de confiance), ensuite Cloudflare seulement
export const confianceProxy = (adresse, i) => i === 0 || estCloudflare(adresse);
