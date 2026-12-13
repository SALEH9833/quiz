import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { API, MOT_DE_PASSE, invite, creerCompte, viderBase, fermerConnexions, requete } from './aide/api.js';

before(viderBase);
after(fermerConnexions);

const inscription = (agent, donnees) => agent.post(`${API}/comptes/inscription`).send(donnees);
const connexion = (agent, email, motDePasse = MOT_DE_PASSE) =>
  agent.post(`${API}/comptes/connexion`).send({ email, motDePasse });

describe('Inscription', () => {
  it('201 + cookie de session httpOnly, sans le haché du mot de passe', async () => {
    const res = await inscription(invite(), { pseudo: 'alice', email: 'Alice@Exemple.com', motDePasse: MOT_DE_PASSE });
    assert.equal(res.status, 201);
    assert.equal(res.body.pseudo, 'alice');
    assert.equal(res.body.email, 'alice@exemple.com');         // e-mail mis en minuscules
    assert.equal(res.body.role, 'JOUEUR');
    assert.equal(res.body.motDePasseHache, undefined);
    assert.ok('creeLe' in res.body, 'réponse en camelCase');

    const cookie = res.headers['set-cookie'].join(';');
    assert.match(cookie, /session=/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
  });

  it('409 si le pseudo ou l’e-mail est déjà pris (RG-16)', async () => {
    const pseudoPris = await inscription(invite(), { pseudo: 'alice', email: 'autre@exemple.com', motDePasse: MOT_DE_PASSE });
    assert.equal(pseudoPris.status, 409);
    const emailPris = await inscription(invite(), { pseudo: 'alice2', email: 'ALICE@exemple.com', motDePasse: MOT_DE_PASSE });
    assert.equal(emailPris.status, 409);
  });

  const invalides = [
    ['pseudo trop court', { pseudo: 'ab', email: 'a@b.fr', motDePasse: MOT_DE_PASSE }],
    ['pseudo avec espace', { pseudo: 'a b c', email: 'a@b.fr', motDePasse: MOT_DE_PASSE }],
    ['e-mail invalide', { pseudo: 'bob', email: 'pas-un-email', motDePasse: MOT_DE_PASSE }],
    ['mot de passe trop court', { pseudo: 'bob', email: 'b@b.fr', motDePasse: 'court' }],
    ['mot de passe > 72 octets', { pseudo: 'bob', email: 'b@b.fr', motDePasse: 'é'.repeat(37) }],
    ['types incorrects', { pseudo: ['bob'], email: 'b@b.fr', motDePasse: MOT_DE_PASSE }],
    ['corps vide', {}],
  ];
  for (const [nom, donnees] of invalides) {
    it(`400 : ${nom}`, async () => {
      const res = await inscription(invite(), donnees);
      assert.equal(res.status, 400);
      assert.equal(typeof res.body.erreur, 'string');
    });
  }

  it('400 si le JSON est mal formé', async () => {
    const res = await invite().post(`${API}/comptes/inscription`).set('Content-Type', 'application/json').send('{ pas du json');
    assert.equal(res.status, 400);
    assert.equal(res.body.erreur, 'JSON invalide');
  });
});

describe('Connexion et session', () => {
  it('connexion → moi → déconnexion → moi null', async () => {
    const agent = invite();
    await connexion(agent, 'alice@exemple.com').expect(200);
    const moi = await agent.get(`${API}/comptes/moi`).expect(200);
    assert.equal(moi.body.pseudo, 'alice');

    await agent.post(`${API}/comptes/deconnexion`).expect(204);
    const apres = await agent.get(`${API}/comptes/moi`).expect(200);
    assert.equal(apres.body, null);
  });

  it('même message 401 pour un mauvais mot de passe et un e-mail inconnu', async () => {
    const mauvais = await connexion(invite(), 'alice@exemple.com', 'faux-mot-de-passe');
    const inconnu = await connexion(invite(), 'personne@exemple.com');
    assert.equal(mauvais.status, 401);
    assert.equal(inconnu.status, 401);
    assert.equal(mauvais.body.erreur, inconnu.body.erreur);
  });

  it('401 pour se déconnecter sans être connecté', async () => {
    await invite().post(`${API}/comptes/deconnexion`).expect(401);
  });

  it('un jeton falsifié est ignoré : on reste invité', async () => {
    const { utilisateur } = await creerCompte();
    const faux = jwt.sign({ sub: utilisateur.id }, 'un-autre-secret-de-plus-de-32-caracteres!!', { algorithm: 'HS256' });
    const res = await invite().get(`${API}/comptes/moi`).set('Cookie', `session=${faux}`).expect(200);
    assert.equal(res.body, null);
  });

  it('compte désactivé : session coupée et connexion refusée (RG-17)', async () => {
    const { agent, utilisateur } = await creerCompte();
    await requete('UPDATE utilisateur SET actif = false WHERE id = $1', [utilisateur.id]);

    const moi = await agent.get(`${API}/comptes/moi`).expect(200);
    assert.equal(moi.body, null);
    await connexion(invite(), utilisateur.email).expect(401);
  });
});

describe('Routes inconnues', () => {
  it('404 JSON', async () => {
    const res = await invite().get(`${API}/n-existe-pas`).expect(404);
    assert.equal(res.body.erreur, 'Route introuvable');
  });

  it("n'annonce pas Express", async () => {
    const res = await invite().get(`${API}/comptes/moi`);
    assert.equal(res.headers['x-powered-by'], undefined);
  });
});

describe('Déconnexion après 30 minutes d’inactivité', () => {
  const jwtSign = async (payload, options) => (await import('jsonwebtoken')).default.sign(payload, process.env.JWT_SECRET, { algorithm: 'HS256', audience: 'quiz-session', ...options });
  const cookie = (jeton) => `session=${jeton}`;

  it('le cookie de session ne vit que 30 minutes, et chaque requête (après 1 min) le prolonge', async () => {
    const { agent, utilisateur } = await creerCompte('JOUEUR');
    const vieux = await jwtSign({ sub: utilisateur.id, debut: Math.floor(Date.now() / 1000) - 600, iat: Math.floor(Date.now() / 1000) - 120 }, { expiresIn: '30m' });
    const r = await invite().get(`${API}/comptes/moi`).set('Cookie', cookie(vieux)).expect(200);
    assert.equal(r.body.id, utilisateur.id);
    const nouveau = r.headers['set-cookie']?.find((c) => c.startsWith('session='));
    assert.ok(nouveau, 'cookie renouvelé');
    assert.match(nouveau, /Max-Age=1800/);
    await agent.get(`${API}/comptes/moi`).expect(200);
  });

  it('30 minutes sans rien : déconnecté (le jeton a expiré)', async () => {
    const { utilisateur } = await creerCompte('JOUEUR');
    const ilYa = Math.floor(Date.now() / 1000) - 31 * 60;
    const expire = await jwtSign({ sub: utilisateur.id, debut: ilYa, iat: ilYa, exp: ilYa + 30 * 60 });
    const r = await invite().get(`${API}/comptes/moi`).set('Cookie', cookie(expire)).expect(200);
    assert.equal(r.body, null);
    assert.ok(r.headers['set-cookie']?.some((c) => c.startsWith('session=;')), 'le cookie est effacé');
  });

  it('plus de 12 h après la connexion : la session n’est plus prolongée', async () => {
    const { utilisateur } = await creerCompte('JOUEUR');
    const maintenant = Math.floor(Date.now() / 1000);
    const ancien = await jwtSign({ sub: utilisateur.id, debut: maintenant - 13 * 3600, iat: maintenant - 120 }, { expiresIn: '30m' });
    const r = await invite().get(`${API}/comptes/moi`).set('Cookie', cookie(ancien)).expect(200);
    assert.equal(r.body.id, utilisateur.id);                       // encore valable…
    assert.ok(!r.headers['set-cookie']?.some((c) => c.startsWith('session=e')), 'pas renouvelé');   // …mais pas prolongé
  });
});
