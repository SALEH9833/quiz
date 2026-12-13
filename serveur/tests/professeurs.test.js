import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, MOT_DE_PASSE, UUID_INCONNU, invite, creerCompte, viderBase, fermerConnexions } from './aide/api.js';
import { boiteDeTest } from '../src/courriel.js';

const INFOS = {
  etablissement: 'EST Safi', matiere: 'Développement web',
  message: 'Je veux faire passer des examens à mes étudiants de licence.', lien: 'https://www.linkedin.com/in/exemple',
};
const dernierMail = (email) => boiteDeTest.findLast((m) => m.a === email);

let admin;
let adminEmail;
before(async () => {
  await viderBase();
  ({ agent: admin, utilisateur: { email: adminEmail } } = await creerCompte('ADMIN'));
});
after(fermerConnexions);

describe('Demande de compte professeur (invité)', () => {
  const prof = invite();
  let demandeId;

  it('crée le compte joueur, la demande, connecte et prévient l’admin', async () => {
    const res = await prof.post(`${API}/professeurs/demandes`)
      .send({ pseudo: 'prof_sara', email: 'Sara@Ecole.ma', motDePasse: MOT_DE_PASSE, ...INFOS }).expect(201);
    assert.equal(res.body.utilisateur.role, 'JOUEUR');
    assert.equal(res.body.utilisateur.email, 'sara@ecole.ma');
    assert.equal(res.body.demande.statut, 'EN_ATTENTE');
    assert.equal(res.body.demande.lien, 'https://www.linkedin.com/in/exemple');
    demandeId = res.body.demande.id;
    const moi = await prof.get(`${API}/comptes/moi`).expect(200);
    assert.equal(moi.body.pseudo, 'prof_sara');
    assert.match(dernierMail(adminEmail).texte, /prof_sara.*\n\nÉtablissement : EST Safi/s);
  });

  it('le professeur voit sa demande en attente', async () => {
    const res = await prof.get(`${API}/professeurs/demandes/moi`).expect(200);
    assert.equal(res.body.statut, 'EN_ATTENTE');
    assert.equal(res.body.matiere, 'Développement web');
  });

  it('une seule demande en attente à la fois', async () => {
    const res = await prof.post(`${API}/professeurs/demandes`).send(INFOS).expect(409);
    assert.match(res.body.erreur, /déjà en attente/);
  });

  it('avant l’acceptation, pas d’accès à l’espace créateur', async () => {
    await prof.get(`${API}/createur/quiz`).expect(403);
  });

  it('seul l’admin voit et traite les demandes', async () => {
    await prof.get(`${API}/admin/demandes-professeur`).expect(403);
    await invite().get(`${API}/admin/demandes-professeur`).expect(401);
    const res = await admin.get(`${API}/admin/demandes-professeur`).expect(200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].pseudo, 'prof_sara');
    const tableau = await admin.get(`${API}/admin/tableau-de-bord`).expect(200);
    assert.equal(tableau.body.demandesProfesseur, 1);
  });

  it('accepter : le compte devient créateur tout de suite et reçoit un e-mail', async () => {
    const res = await admin.patch(`${API}/admin/demandes-professeur/${demandeId}`).send({ decision: 'ACCEPTEE' }).expect(200);
    assert.equal(res.body.statut, 'ACCEPTEE');
    const moi = await prof.get(`${API}/comptes/moi`).expect(200);
    assert.equal(moi.body.role, 'CREATEUR');
    await prof.get(`${API}/createur/quiz`).expect(200);
    assert.match(dernierMail('sara@ecole.ma').sujet, /activé/);
  });

  it('une demande déjà traitée ne se traite pas deux fois', async () => {
    await admin.patch(`${API}/admin/demandes-professeur/${demandeId}`).send({ decision: 'REFUSEE', motif: 'Erreur' }).expect(409);
    await admin.patch(`${API}/admin/demandes-professeur/${UUID_INCONNU}`).send({ decision: 'ACCEPTEE' }).expect(404);
  });

  it('un créateur ne redemande pas', async () => {
    await prof.post(`${API}/professeurs/demandes`).send(INFOS).expect(409);
  });
});

describe('Demande de compte professeur (joueur connecté) et refus', () => {
  let joueur;
  let email;
  let demandeId;
  before(async () => {
    ({ agent: joueur, utilisateur: { email } } = await creerCompte());
  });

  it('un joueur dépose sa demande sans recréer de compte', async () => {
    const res = await joueur.post(`${API}/professeurs/demandes`).send({ ...INFOS, lien: '' }).expect(201);
    assert.equal(res.body.demande.lien, null);
    demandeId = res.body.demande.id;
  });

  it('refuser exige un motif, qui est envoyé par e-mail', async () => {
    await admin.patch(`${API}/admin/demandes-professeur/${demandeId}`).send({ decision: 'REFUSEE' }).expect(400);
    const res = await admin.patch(`${API}/admin/demandes-professeur/${demandeId}`)
      .send({ decision: 'REFUSEE', motif: 'Établissement introuvable' }).expect(200);
    assert.equal(res.body.statut, 'REFUSEE');
    assert.equal(res.body.motifRefus, 'Établissement introuvable');
    assert.match(dernierMail(email).texte, /Motif : Établissement introuvable/);
    const moi = await joueur.get(`${API}/comptes/moi`).expect(200);
    assert.equal(moi.body.role, 'JOUEUR');
  });

  it('après un refus, une nouvelle demande est possible', async () => {
    await joueur.post(`${API}/professeurs/demandes`).send(INFOS).expect(201);
  });
});

describe('Demande de compte professeur : validation', () => {
  const base = { pseudo: 'prof_x', email: 'x@ecole.ma', motDePasse: MOT_DE_PASSE, ...INFOS };

  it('refuse les champs manquants ou trop courts', async () => {
    await invite().post(`${API}/professeurs/demandes`).send({ ...base, etablissement: ' ' }).expect(400);
    await invite().post(`${API}/professeurs/demandes`).send({ ...base, message: 'court' }).expect(400);
    await invite().post(`${API}/professeurs/demandes`).send({ ...base, motDePasse: 'court' }).expect(400);
  });

  it('le lien de preuve doit être en https', async () => {
    const res = await invite().post(`${API}/professeurs/demandes`).send({ ...base, lien: 'javascript:alert(1)' }).expect(400);
    assert.match(res.body.erreur, /https/);
    await invite().post(`${API}/professeurs/demandes`).send({ ...base, lien: 'http://ecole.ma' }).expect(400);
  });

  it('un e-mail déjà utilisé : 409, et aucun compte créé à moitié', async () => {
    await invite().post(`${API}/professeurs/demandes`).send({ ...base, email: 'sara@ecole.ma', pseudo: 'autre_prof' }).expect(409);
    await invite().post(`${API}/comptes/connexion`).send({ email: 'sara@ecole.ma', motDePasse: MOT_DE_PASSE }).expect(200);
    await invite().post(`${API}/professeurs/demandes`).send({ ...base, pseudo: 'autre_prof', email: 'nouveau@ecole.ma' }).expect(201);
  });

  it('décision invalide', async () => {
    await admin.patch(`${API}/admin/demandes-professeur/${UUID_INCONNU}`).send({ decision: 'PEUT_ETRE' }).expect(400);
    await admin.get(`${API}/admin/demandes-professeur?statut=NIMPORTE`).expect(400);
    const toutes = await admin.get(`${API}/admin/demandes-professeur?statut=TOUTES`).expect(200);
    assert.ok(toutes.body.length >= 3);
  });
});
