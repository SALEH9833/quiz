// Double authentification (BF-C34) : TOTP RFC 6238, connexion en deux étapes, codes de secours,
// et administration réservée aux comptes qui l'ont activée
import './aide/admin2faObligatoire.js';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, viderBase, fermerConnexions, MOT_DE_PASSE } from './aide/api.js';
import { codeDuPas, verifierCode, deBase32, base32, pasActuel, chiffrer, dechiffrer, PERIODE } from '../src/securite/deuxFacteurs.js';

after(fermerConnexions);

describe('TOTP (RFC 6238)', () => {
  // Vecteurs officiels de la RFC 6238 (SHA-1, clé « 12345678901234567890 »), sur 6 chiffres
  const cle = Buffer.from('12345678901234567890');
  for (const [secondes, attendu] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037']]) {
    it(`t = ${secondes} s → ${attendu}`, () => assert.equal(codeDuPas(cle, Math.floor(secondes / PERIODE)), attendu));
  }
  it('base32 aller-retour, code accepté à ±30 s, refusé avant le dernier pas utilisé, chiffrement réversible', () => {
    assert.deepEqual(deBase32(base32(cle)), cle);
    const maintenant = 1111111111 * 1000;
    const pas = pasActuel(maintenant);
    assert.equal(verifierCode(cle, codeDuPas(cle, pas - 1), null, maintenant), pas - 1);
    assert.equal(verifierCode(cle, codeDuPas(cle, pas + 1), null, maintenant), pas + 1);
    assert.equal(verifierCode(cle, codeDuPas(cle, pas - 2), null, maintenant), null);
    assert.equal(verifierCode(cle, codeDuPas(cle, pas), pas, maintenant), null);       // déjà utilisé
    assert.equal(verifierCode(cle, 'abcdef', null, maintenant), null);
    assert.deepEqual(dechiffrer(chiffrer(cle)), cle);
    assert.notEqual(chiffrer(cle), chiffrer(cle));                                      // IV aléatoire
  });
});

describe('Connexion avec la double authentification', () => {
  let admin;
  let email;
  let cle;
  let secours;
  const codeMaintenant = (decalage = 0) => codeDuPas(cle, pasActuel() + decalage);

  before(async () => {
    await viderBase();
    let utilisateur;
    ({ agent: admin, utilisateur } = await creerCompte('ADMIN'));
    ({ email } = utilisateur);
  });

  it('sans double authentification, l’administration est refusée (403 DEUX_FACTEURS_REQUIS)', async () => {
    const { body } = await admin.get(`${API}/admin/utilisateurs`).expect(403);
    assert.equal(body.code, 'DEUX_FACTEURS_REQUIS');
  });

  it('activer : préparer (QR code), un code faux refusé, le bon active et donne 8 codes de secours', async () => {
    const { body: p } = await admin.post(`${API}/comptes/moi/deux-facteurs/preparer`).expect(200);
    assert.match(p.adresse, /^otpauth:\/\/totp\/Quiz%3A.+\?secret=[A-Z2-7]+&issuer=Quiz/);
    cle = deBase32(p.secret);
    await admin.post(`${API}/comptes/moi/deux-facteurs/activer`).send({ code: '000000' }).expect(400);
    const { body } = await admin.post(`${API}/comptes/moi/deux-facteurs/activer`).send({ code: codeMaintenant() }).expect(200);
    assert.equal(body.codesSecours.length, 8);
    assert.match(body.codesSecours[0], /^[a-z2-7]{5}-[a-z2-7]{5}$/);
    secours = body.codesSecours;
    await admin.post(`${API}/comptes/moi/deux-facteurs/preparer`).expect(409);
    const { body: moi } = await admin.get(`${API}/comptes/moi`).expect(200);
    assert.equal(moi.deuxFacteursActif, true);
    assert.equal(moi.deuxFacteursSecret, undefined);
    await admin.get(`${API}/admin/utilisateurs`).expect(200);              // la même session continue
  });

  it('se connecter : le mot de passe ne donne pas de session, le code oui ; un code ne sert qu’une fois', async () => {
    const navigateur = invite();
    const { body: etape1, headers } = await navigateur.post(`${API}/comptes/connexion`).send({ email, motDePasse: MOT_DE_PASSE }).expect(200);
    assert.equal(etape1.deuxFacteurs, true);
    assert.equal(headers['set-cookie'], undefined);
    assert.equal(JSON.stringify(etape1).includes(email), false);
    assert.equal((await navigateur.get(`${API}/comptes/moi`).expect(200)).body, null);
    await navigateur.post(`${API}/comptes/connexion/code`).send({ jeton: etape1.jeton, code: '123456' }).expect(401);
    await navigateur.post(`${API}/comptes/connexion/code`).send({ jeton: 'faux', code: codeMaintenant(1) }).expect(401);
    const { body: u } = await navigateur.post(`${API}/comptes/connexion/code`).send({ jeton: etape1.jeton, code: codeMaintenant(1) }).expect(200);
    assert.equal(u.email, email);
    await navigateur.get(`${API}/admin/utilisateurs`).expect(200);
    // Le même code (ou un plus ancien) ne marche plus : quelqu'un qui l'aurait vu ne peut pas s'en servir
    const autre = invite();
    const { body: e2 } = await autre.post(`${API}/comptes/connexion`).send({ email, motDePasse: MOT_DE_PASSE }).expect(200);
    await autre.post(`${API}/comptes/connexion/code`).send({ jeton: e2.jeton, code: codeMaintenant(1) }).expect(401);
    await autre.post(`${API}/comptes/connexion/code`).send({ jeton: e2.jeton, code: codeMaintenant(0) }).expect(401);
  });

  it('un code de secours remplace le code une seule fois', async () => {
    const navigateur = invite();
    const { body: e } = await navigateur.post(`${API}/comptes/connexion`).send({ email, motDePasse: MOT_DE_PASSE }).expect(200);
    await navigateur.post(`${API}/comptes/connexion/code`).send({ jeton: e.jeton, code: secours[0].toUpperCase() }).expect(200);
    const encore = invite();
    const { body: e2 } = await encore.post(`${API}/comptes/connexion`).send({ email, motDePasse: MOT_DE_PASSE }).expect(200);
    await encore.post(`${API}/comptes/connexion/code`).send({ jeton: e2.jeton, code: secours[0] }).expect(401);
    await encore.post(`${API}/comptes/connexion/code`).send({ jeton: e2.jeton, code: secours[1].replace('-', '') }).expect(200);
  });

  it('nouveaux codes de secours et désactivation : mot de passe ET code exigés', async () => {
    await admin.post(`${API}/comptes/moi/deux-facteurs/codes-secours`).send({ motDePasse: 'faux', code: secours[2] }).expect(403);
    const { body } = await admin.post(`${API}/comptes/moi/deux-facteurs/codes-secours`).send({ motDePasse: MOT_DE_PASSE, code: secours[2] }).expect(200);
    assert.equal(body.codesSecours.length, 8);
    await admin.post(`${API}/comptes/moi/deux-facteurs/desactiver`).send({ motDePasse: MOT_DE_PASSE, code: secours[3] }).expect(403);   // anciens codes effacés
    await admin.post(`${API}/comptes/moi/deux-facteurs/desactiver`).send({ motDePasse: MOT_DE_PASSE }).expect(403);
    await admin.post(`${API}/comptes/moi/deux-facteurs/desactiver`).send({ motDePasse: MOT_DE_PASSE, code: body.codesSecours[0] }).expect(204);
    const navigateur = invite();
    const { body: u } = await navigateur.post(`${API}/comptes/connexion`).send({ email, motDePasse: MOT_DE_PASSE }).expect(200);
    assert.equal(u.deuxFacteurs, undefined);
    assert.equal(u.email, email);
    await admin.get(`${API}/admin/utilisateurs`).expect(403);
  });

  it('un joueur peut aussi l’activer ; un invité ne peut rien préparer', async () => {
    const { agent: joueur } = await creerCompte();
    await joueur.post(`${API}/comptes/moi/deux-facteurs/preparer`).expect(200);
    await invite().post(`${API}/comptes/moi/deux-facteurs/preparer`).expect(401);
  });
});
