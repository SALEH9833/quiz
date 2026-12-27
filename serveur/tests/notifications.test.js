// Les notifications (BF-C35, RG-68) : abonner un appareil, choisir ses types, recevoir les notifications
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, viderBase, fermerConnexions, requete } from './aide/api.js';
import { boiteNotifications, notifier } from '../src/fonctionnalites/notifications/notifications.js';

const CLES = { p256dh: `B${'a'.repeat(86)}`, auth: 'abcdefghijklmnopqrstuv' };
const appareil = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/appareil-${n}`, keys: CLES });
let eleve; let compteEleve; let prof; let compteProf;

before(async () => {
  await viderBase();
  ({ agent: eleve, utilisateur: compteEleve } = await creerCompte('JOUEUR'));
  ({ agent: prof, utilisateur: compteProf } = await creerCompte('CREATEUR'));
});
after(fermerConnexions);

it('la clé publique est lisible par tous ; les réglages demandent un compte', async () => {
  const { body } = await invite().get(`${API}/notifications/cle`).expect(200);
  assert.equal(body.active, true);
  await invite().get(`${API}/notifications/reglages`).expect(401);
  const r = await eleve.get(`${API}/notifications/reglages`).expect(200);
  assert.deepEqual(r.body.types, ['MESSAGE', 'CLASSE', 'EXAMEN', 'ABONNEMENT', 'COMPTE']);
  assert.equal(r.body.appareils, 0);
});

it('seule l’adresse d’un vrai service de notification, en https, est acceptée', async () => {
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://exemple.com/push', 'https://169.254.169.254/latest',
    'https://fcm.googleapis.com.exemple.com/x', 'https://fcm.googleapis.com:8443/x', 'pas une adresse']) {
    await eleve.post(`${API}/notifications/abonnement`).send({ endpoint, keys: CLES }).expect(400);
  }
  await eleve.post(`${API}/notifications/abonnement`).send({ ...appareil(1), keys: { p256dh: 'court', auth: 'x' } }).expect(400);
  await eleve.post(`${API}/notifications/abonnement`).send(appareil(1)).expect(201);
  await eleve.post(`${API}/notifications/abonnement`).send(appareil(1)).expect(201);   // le même appareil : pas de doublon
  const r = await eleve.get(`${API}/notifications/reglages`).expect(200);
  assert.equal(r.body.appareils, 1);
});

it('un message privé envoie une notification au destinataire, dans sa langue', async () => {
  await requete(`UPDATE utilisateur SET langue = 'en' WHERE id = $1`, [compteEleve.id]);
  boiteNotifications.length = 0;
  await prof.post(`${API}/messages/${compteEleve.id}`).send({ texte: 'Bonjour, as-tu fini le devoir ?' }).expect(201);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(boiteNotifications.length, 1);
  assert.equal(boiteNotifications[0].titre, `New message from ${compteProf.pseudo}`);
  assert.equal(boiteNotifications[0].texte, 'Bonjour, as-tu fini le devoir ?');
  assert.equal(boiteNotifications[0].lien, '/profil/messages');
});

it('un type désactivé n’envoie plus rien ; les types inconnus sont refusés', async () => {
  await eleve.put(`${API}/notifications/reglages`).send({ types: ['INCONNU'] }).expect(400);
  await eleve.put(`${API}/notifications/reglages`).send({ types: ['EXAMEN'] }).expect(200);
  boiteNotifications.length = 0;
  assert.equal(await notifier([compteEleve.id], 'MESSAGE', { titre: 'x', texte: 'y' }), 0);
  assert.equal(await notifier([compteEleve.id], 'EXAMEN', { titre: 'x', texte: 'y' }), 1);
});

it('se désabonner retire l’appareil ; un autre compte ne peut pas le retirer', async () => {
  await prof.post(`${API}/notifications/desabonnement`).send(appareil(1)).expect(204);
  assert.equal((await eleve.get(`${API}/notifications/reglages`)).body.appareils, 1);
  await eleve.post(`${API}/notifications/desabonnement`).send(appareil(1)).expect(204);
  assert.equal((await eleve.get(`${API}/notifications/reglages`)).body.appareils, 0);
});
