import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, UUID_INCONNU, creerCompte, creerBrouillon, viderBase, fermerConnexions } from './aide/api.js';

let admin;
let createur;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
});
after(fermerConnexions);

async function quizSoumis() {
  const quiz = await creerBrouillon(createur);
  await createur.post(`${API}/createur/quiz/${quiz.id}/soumettre`).expect(200);
  return quiz;
}
const decider = (id, corps) => admin.patch(`${API}/admin/quiz/${id}`).send(corps);

describe('Accès', () => {
  it('403 pour un créateur', async () => {
    await createur.get(`${API}/admin/quiz`).expect(403);
  });
});

describe('Lister et relire', () => {
  it('filtre par statut, 400 pour un statut inconnu', async () => {
    const quiz = await quizSoumis();
    const res = await admin.get(`${API}/admin/quiz?statut=SOUMIS`).expect(200);
    assert.ok(res.body.some((q) => q.id === quiz.id));
    assert.ok(res.body.every((q) => q.statut === 'SOUMIS'));
    await admin.get(`${API}/admin/quiz?statut=PIRATE`).expect(400);
  });

  it('relit le quiz complet, bonnes réponses comprises ; 404 sinon', async () => {
    const quiz = await quizSoumis();
    const res = await admin.get(`${API}/admin/quiz/${quiz.id}`).expect(200);
    assert.equal(res.body.questions.length, 5);
    assert.ok('estCorrecte' in res.body.questions[0].reponses[0]);
    await admin.get(`${API}/admin/quiz/${UUID_INCONNU}`).expect(404);
  });
});

describe('Décisions (BF-A01, BF-A02, RG-01)', () => {
  for (const decision of ['constructor', 'toString', '__proto__', '', 42]) {
    it(`400 pour la décision piège ${JSON.stringify(decision)}`, async () => {
      const quiz = await quizSoumis();
      await decider(quiz.id, { decision }).expect(400);
    });
  }

  it('refuser exige un motif de 5 à 500 caractères', async () => {
    const quiz = await quizSoumis();
    await decider(quiz.id, { decision: 'refuser' }).expect(400);
    await decider(quiz.id, { decision: 'refuser', motif: '  ok  ' }).expect(400);
    await decider(quiz.id, { decision: 'refuser', motif: 'x'.repeat(501) }).expect(400);
  });

  it('cycle complet : refusé → corrigé → resoumis → validé', async () => {
    const quiz = await quizSoumis();

    const refus = await decider(quiz.id, { decision: 'refuser', motif: '  Variez les questions.  ' }).expect(200);
    assert.equal(refus.body.statut, 'REFUSE');
    assert.equal(refus.body.motifRefus, 'Variez les questions.');

    await decider(quiz.id, { decision: 'valider' }).expect(409);         // on ne valide pas un refusé

    const liste = await createur.get(`${API}/createur/quiz`).expect(200);
    assert.equal(liste.body.find((q) => q.id === quiz.id).motifRefus, 'Variez les questions.');

    const corrige = await createur.patch(`${API}/createur/quiz/${quiz.id}`).send({ titre: 'Titre corrigé' }).expect(200);
    assert.equal(corrige.body.statut, 'BROUILLON');

    const resoumis = await createur.post(`${API}/createur/quiz/${quiz.id}/soumettre`).expect(200);
    assert.equal(resoumis.body.motifRefus, null);                          // l'ancien motif est effacé

    const valide = await decider(quiz.id, { decision: 'valider' }).expect(200);
    assert.equal(valide.body.statut, 'PUBLIE');
    assert.ok(valide.body.publieLe);
  });

  it('dépublier puis archiver', async () => {
    const quiz = await quizSoumis();
    await decider(quiz.id, { decision: 'valider' }).expect(200);
    const depublie = await decider(quiz.id, { decision: 'depublier' }).expect(200);
    assert.equal(depublie.body.statut, 'BROUILLON');
    assert.equal(depublie.body.publieLe, null);

    await decider(quiz.id, { decision: 'archiver' }).expect(409);         // seul un PUBLIE s'archive
  });

  it("publication directe : ses propres quiz seulement (RG-05)", async () => {
    const quizCreateur = await creerBrouillon(createur);
    await decider(quizCreateur.id, { decision: 'publier' }).expect(403);

    const quizAdmin = await creerBrouillon(admin);
    const res = await decider(quizAdmin.id, { decision: 'publier' }).expect(200);
    assert.equal(res.body.statut, 'PUBLIE');
  });

  it('409 : publier directement un quiz de moins de 5 questions (RG-03)', async () => {
    const quiz = await creerBrouillon(admin, { questions: [] });
    await decider(quiz.id, { decision: 'publier' }).expect(409);
  });

  it('404 pour un quiz inconnu', async () => {
    await decider(UUID_INCONNU, { decision: 'valider' }).expect(404);
  });
});
