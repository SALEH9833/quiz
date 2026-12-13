import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, MOT_DE_PASSE, UUID_INCONNU, invite, creerCompte, creerQuizPublie, viderBase, fermerConnexions, requete } from './aide/api.js';
import { boiteDeTest } from '../src/courriel.js';

const INFOS = {
  etablissement: 'EST Safi', matiere: 'Développement web',
  message: 'Je veux faire passer des examens à mes étudiants de licence.', lien: 'https://www.linkedin.com/in/exemple',
};
const dernierMail = (email) => boiteDeTest.findLast((m) => m.a === email);
const jetonActivation = (email) => dernierMail(email)?.texte.match(/\/activer\/([A-Za-z0-9_-]{43})/)?.[1];

let admin;
let adminEmail;
before(async () => {
  await viderBase();
  ({ agent: admin, utilisateur: { email: adminEmail } } = await creerCompte('ADMIN'));
});
after(fermerConnexions);

describe('Demande de compte professeur : nouveau professeur', () => {
  let demandeId;
  const demander = (corps) => invite().post(`${API}/professeurs/demandes`).send(corps);

  it('dépose la demande sans créer de compte ni connecter', async () => {
    const agent = invite();
    const res = await agent.post(`${API}/professeurs/demandes`).send({ pseudo: 'prof_sara', email: 'Sara@Ecole.ma', ...INFOS }).expect(201);
    assert.equal(res.body.statut, 'EN_ATTENTE');
    assert.equal(res.body.email, 'sara@ecole.ma');
    assert.equal(res.headers['set-cookie'], undefined);
    demandeId = res.body.id;
    const { rows } = await requete('SELECT 1 FROM utilisateur WHERE email = $1', ['sara@ecole.ma']);
    assert.equal(rows.length, 0, 'aucun compte avant la décision');
    assert.match(dernierMail('sara@ecole.ma').sujet, /bien reçue/);
    assert.match(dernierMail(adminEmail).texte, /prof_sara.*Établissement : EST Safi/s);
  });

  it('une seule demande en attente par e-mail', async () => {
    const res = await demander({ pseudo: 'prof_sara2', email: 'sara@ecole.ma', ...INFOS }).expect(409);
    assert.match(res.body.erreur, /déjà en attente/);
  });

  it('seul l’admin voit et traite les demandes', async () => {
    await invite().get(`${API}/admin/demandes-professeur`).expect(401);
    const res = await admin.get(`${API}/admin/demandes-professeur`).expect(200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].pseudo, 'prof_sara');
    const tableau = await admin.get(`${API}/admin/tableau-de-bord`).expect(200);
    assert.equal(tableau.body.demandesProfesseur, 1);
  });

  it('accepter crée le compte professeur et envoie un lien d’activation', async () => {
    const res = await admin.patch(`${API}/admin/demandes-professeur/${demandeId}`).send({ decision: 'ACCEPTEE' }).expect(200);
    assert.equal(res.body.statut, 'ACCEPTEE');
    assert.equal(res.body.compteCree, true);
    assert.equal(res.body.aActiver, true);
    const { rows } = await requete('SELECT role FROM utilisateur WHERE email = $1', ['sara@ecole.ma']);
    assert.equal(rows[0].role, 'CREATEUR');
    assert.match(dernierMail('sara@ecole.ma').sujet, /a été créé/);
    assert.ok(jetonActivation('sara@ecole.ma'));
  });

  it('avant l’activation, personne ne peut se connecter à ce compte', async () => {
    await invite().post(`${API}/comptes/connexion`).send({ email: 'sara@ecole.ma', motDePasse: MOT_DE_PASSE }).expect(401);
  });

  it('l’admin peut renvoyer le lien', async () => {
    const avant = jetonActivation('sara@ecole.ma');
    await admin.post(`${API}/admin/demandes-professeur/${demandeId}/activation`).expect(200);
    assert.notEqual(jetonActivation('sara@ecole.ma'), avant);
  });

  it('le lien confirme que c’est lui : il choisit son mot de passe, puis se connecte en professeur', async () => {
    await invite().post(`${API}/comptes/reinitialiser`).send({ jeton: jetonActivation('sara@ecole.ma'), nouveauMotDePasse: MOT_DE_PASSE }).expect(204);
    const prof = invite();
    const res = await prof.post(`${API}/comptes/connexion`).send({ email: 'sara@ecole.ma', motDePasse: MOT_DE_PASSE }).expect(200);
    assert.equal(res.body.role, 'CREATEUR');
    assert.equal(res.body.pseudo, 'prof_sara');
    await prof.get(`${API}/createur/quiz`).expect(200);
    const liste = await admin.get(`${API}/admin/demandes-professeur?statut=ACCEPTEE`).expect(200);
    assert.equal(liste.body[0].aActiver, false);
    await admin.post(`${API}/admin/demandes-professeur/${demandeId}/activation`).expect(409);
  });

  it('une demande déjà traitée ne se traite pas deux fois', async () => {
    await admin.patch(`${API}/admin/demandes-professeur/${demandeId}`).send({ decision: 'REFUSEE', motif: 'Erreur' }).expect(409);
    await admin.patch(`${API}/admin/demandes-professeur/${UUID_INCONNU}`).send({ decision: 'ACCEPTEE' }).expect(404);
  });

  it('un pseudo pris par un autre compte est refusé', async () => {
    await demander({ pseudo: 'prof_sara', email: 'autre@ecole.ma', ...INFOS }).expect(409);
  });
});

describe('Demande de compte professeur : un joueur garde un seul compte', () => {
  let joueur;
  let email;
  let pseudo;
  let demandeId;
  before(async () => {
    ({ agent: joueur, utilisateur: { email, pseudo } } = await creerCompte());
  });

  it('le joueur connecté dépose sa demande avec son compte', async () => {
    const res = await joueur.post(`${API}/professeurs/demandes`).send({ ...INFOS, lien: '' }).expect(201);
    assert.equal(res.body.email, email);
    assert.equal(res.body.lien, null);
    demandeId = res.body.id;
    const moi = await joueur.get(`${API}/professeurs/demandes/moi`).expect(200);
    assert.equal(moi.body.statut, 'EN_ATTENTE');
  });

  it('refuser exige un motif, envoyé par e-mail', async () => {
    await admin.patch(`${API}/admin/demandes-professeur/${demandeId}`).send({ decision: 'REFUSEE' }).expect(400);
    const res = await admin.patch(`${API}/admin/demandes-professeur/${demandeId}`)
      .send({ decision: 'REFUSEE', motif: 'Établissement introuvable' }).expect(200);
    assert.equal(res.body.motifRefus, 'Établissement introuvable');
    assert.match(dernierMail(email).texte, /Motif : Établissement introuvable/);
  });

  it('après un refus, il redemande ; accepté, son MÊME compte devient professeur', async () => {
    const res = await joueur.post(`${API}/professeurs/demandes`).send(INFOS).expect(201);
    await admin.patch(`${API}/admin/demandes-professeur/${res.body.id}`).send({ decision: 'ACCEPTEE' }).expect(200);
    const { rows } = await requete('SELECT count(*)::int AS n, max(role) AS role FROM utilisateur WHERE email = $1', [email]);
    assert.deepEqual(rows[0], { n: 1, role: 'CREATEUR' });
    const moi = await joueur.get(`${API}/comptes/moi`).expect(200);
    assert.equal(moi.body.pseudo, pseudo);
    assert.equal(moi.body.role, 'CREATEUR');
    assert.match(dernierMail(email).sujet, /maintenant un compte professeur/);
  });

  it('un professeur ne redemande pas', async () => {
    await joueur.post(`${API}/professeurs/demandes`).send(INFOS).expect(409);
  });
});

describe('Demande de compte professeur : validation', () => {
  const base = { pseudo: 'prof_x', email: 'x@ecole.ma', ...INFOS };
  const demander = (corps) => invite().post(`${API}/professeurs/demandes`).send(corps);

  it('refuse les champs manquants ou trop courts', async () => {
    await demander({ ...base, etablissement: ' ' }).expect(400);
    await demander({ ...base, message: 'court' }).expect(400);
    await demander({ ...base, pseudo: 'a b' }).expect(400);
    await demander({ ...base, email: 'pas-un-email' }).expect(400);
  });

  it('le lien de preuve doit être en https', async () => {
    const res = await demander({ ...base, lien: 'javascript:alert(1)' }).expect(400);
    assert.match(res.body.erreur, /https/);
    await demander({ ...base, lien: 'http://ecole.ma' }).expect(400);
  });

  it('décision ou filtre invalides', async () => {
    await admin.patch(`${API}/admin/demandes-professeur/${UUID_INCONNU}`).send({ decision: 'PEUT_ETRE' }).expect(400);
    await admin.patch(`${API}/admin/demandes-professeur/pas-un-id`).send({ decision: 'ACCEPTEE' }).expect(400);
    await admin.get(`${API}/admin/demandes-professeur?statut=NIMPORTE`).expect(400);
    const toutes = await admin.get(`${API}/admin/demandes-professeur?statut=TOUTES`).expect(200);
    assert.ok(toutes.body.length >= 3);
  });

  it('pseudo déjà pris au moment d’accepter : le compte reçoit pseudo_2', async () => {
    const res = await demander({ ...base, pseudo: 'prof_libre', email: 'libre@ecole.ma' }).expect(201);
    const intrus = invite();
    await intrus.post(`${API}/comptes/inscription`).send({ pseudo: 'prof_libre', email: 'intrus@ecole.ma', motDePasse: MOT_DE_PASSE }).expect(201);
    await admin.patch(`${API}/admin/demandes-professeur/${res.body.id}`).send({ decision: 'ACCEPTEE' }).expect(200);
    const { rows } = await requete('SELECT pseudo FROM utilisateur WHERE email = $1', ['libre@ecole.ma']);
    assert.equal(rows[0].pseudo, 'prof_libre_2');
    assert.match(dernierMail('libre@ecole.ma').texte, /Votre pseudo : prof_libre_2/);
  });
});

describe('Supprimer un utilisateur (admin)', () => {
  it('supprime un joueur et ses parties ; il ne peut plus se connecter', async () => {
    const { agent: joueur, utilisateur } = await creerCompte();
    const { agent: createur } = await creerCompte('CREATEUR');
    const quiz = await creerQuizPublie(createur, admin);
    await joueur.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    await admin.delete(`${API}/admin/utilisateurs/${utilisateur.id}`).expect(204);
    const { rows } = await requete('SELECT 1 FROM utilisateur WHERE id = $1', [utilisateur.id]);
    assert.equal(rows.length, 0);
    const { rows: parties } = await requete('SELECT 1 FROM partie WHERE quiz_id = $1', [quiz.id]);
    assert.equal(parties.length, 0, 'ses parties partent avec lui');
    await invite().post(`${API}/comptes/connexion`).send({ email: utilisateur.email, motDePasse: MOT_DE_PASSE }).expect(401);
    await admin.delete(`${API}/admin/utilisateurs/${utilisateur.id}`).expect(404);
  });

  it('refuse de supprimer son propre compte, ou un auteur de quiz', async () => {
    const moi = await admin.get(`${API}/comptes/moi`).expect(200);
    await admin.delete(`${API}/admin/utilisateurs/${moi.body.id}`).expect(409);
    const { agent: createur, utilisateur } = await creerCompte('CREATEUR');
    const { rows: [cat] } = await requete('SELECT id FROM categorie WHERE cree_par IS NULL LIMIT 1');
    await createur.post(`${API}/createur/quiz`).send({ titre: 'Mon quiz', niveau: 'FACILE', categorieId: cat.id }).expect(201);
    const res = await admin.delete(`${API}/admin/utilisateurs/${utilisateur.id}`).expect(409);
    assert.match(res.body.erreur, /désactivez-le/);
  });

  it('réservé aux admins', async () => {
    const { agent, utilisateur } = await creerCompte('CREATEUR');
    await agent.delete(`${API}/admin/utilisateurs/${utilisateur.id}`).expect(403);
  });
});
