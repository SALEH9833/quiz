import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, UUID_INCONNU, QUESTIONS, invite, creerCompte, creerBrouillon, premiereCategorie,
  viderBase, fermerConnexions,
} from './aide/api.js';

let createur;
let autreCreateur;
let joueur;

before(async () => {
  await viderBase();
  ({ agent: createur } = await creerCompte('CREATEUR'));
  ({ agent: autreCreateur } = await creerCompte('CREATEUR'));
  ({ agent: joueur } = await creerCompte('JOUEUR'));
});
after(fermerConnexions);

describe('Accès à l’espace créateur', () => {
  it('401 pour un invité, 403 pour un joueur', async () => {
    await invite().get(`${API}/createur/quiz`).expect(401);
    await joueur.get(`${API}/createur/quiz`).expect(403);
  });

  it('GET /categories : public, triées par nom', async () => {
    const res = await invite().get(`${API}/categories`).expect(200);
    assert.ok(res.body.length >= 5);
    const noms = res.body.map((c) => c.nom);
    assert.deepEqual(noms, [...noms].sort((a, b) => a.localeCompare(b)));
  });
});

describe('Créer et modifier un quiz (BF-C01)', () => {
  it('201 : un brouillon, réponse en camelCase', async () => {
    const res = await createur.post(`${API}/createur/quiz`).send({
      titre: '  Mon quiz  ', niveau: 'MOYEN', categorieId: await premiereCategorie(),
    }).expect(201);
    assert.equal(res.body.statut, 'BROUILLON');
    assert.equal(res.body.titre, 'Mon quiz');            // espaces retirés
    assert.equal(res.body.dureeTotale, 0);               // pas encore de question
  });

  const invalides = [
    ['titre trop court', { titre: 'ab' }],
    ['niveau inconnu', { niveau: 'EXPERT' }],
  ];
  for (const [nom, modif] of invalides) {
    it(`400 : ${nom}`, async () => {
      const donnees = { titre: 'Titre correct', niveau: 'FACILE', categorieId: await premiereCategorie(), ...modif };
      await createur.post(`${API}/createur/quiz`).send(donnees).expect(400);
    });
  }

  it('400 : catégorie inconnue ou mal formée', async () => {
    const base = { titre: 'Titre correct', niveau: 'FACILE' };
    await createur.post(`${API}/createur/quiz`).send({ ...base, categorieId: UUID_INCONNU }).expect(400);
    await createur.post(`${API}/createur/quiz`).send({ ...base, categorieId: 'abc' }).expect(400);
  });

  it('PATCH partiel : seuls les champs envoyés changent', async () => {
    const quiz = await creerBrouillon(createur, { questions: [] });
    const res = await createur.patch(`${API}/createur/quiz/${quiz.id}`).send({ titre: 'Nouveau titre' }).expect(200);
    assert.equal(res.body.titre, 'Nouveau titre');
    assert.equal(res.body.niveau, 'FACILE');
    assert.equal(res.body.dureeTotale, 0);
  });
});

describe('Questions (BF-C02, RG-06 à RG-08)', () => {
  let quiz;
  before(async () => { quiz = await creerBrouillon(createur, { questions: [] }); });

  const ajouter = (q) => createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send(q);
  const qcm = (reponses, type = 'QCM_UNIQUE') => ({ type, enonce: 'Question ?', reponses });

  it('201 : numérotation automatique 1, 2, 3…', async () => {
    const a = await ajouter(QUESTIONS[0]).expect(201);
    const b = await ajouter(QUESTIONS[1]).expect(201);
    assert.equal(a.body.ordre, 1);
    assert.equal(b.body.ordre, 2);
    assert.equal(a.body.reponses.length, 3);
  });

  const invalides = [
    ['QCM unique avec 2 bonnes réponses', qcm([{ texte: 'A', estCorrecte: true }, { texte: 'B', estCorrecte: true }])],
    ['QCM unique sans bonne réponse', qcm([{ texte: 'A' }, { texte: 'B' }])],
    ['une seule réponse', qcm([{ texte: 'A', estCorrecte: true }])],
    ['7 réponses', qcm([{ texte: 'A', estCorrecte: true }, ...'BCDEFG'.split('').map((t) => ({ texte: t }))])],
    ['QCM multiple avec 1 bonne réponse', qcm([{ texte: 'A', estCorrecte: true }, { texte: 'B' }], 'QCM_MULTIPLE')],
    ['Vrai/Faux avec 3 réponses', qcm([{ texte: 'V', estCorrecte: true }, { texte: 'F' }, { texte: '?' }], 'VRAI_FAUX')],
    ['type inconnu', qcm([{ texte: 'A', estCorrecte: true }, { texte: 'B' }], 'LIBRE')],
    ['réponse vide', qcm([{ texte: '   ', estCorrecte: true }, { texte: 'B' }])],
    ['réponses absentes', { type: 'QCM_UNIQUE', enonce: 'Q ?' }],
    ['image en http://', { ...QUESTIONS[0], image: 'http://exemple.com/a.png' }],
    ['image javascript:', { ...QUESTIONS[0], image: 'javascript:alert(1)' }],
  ];
  for (const [nom, donnees] of invalides) {
    it(`400 : ${nom}`, async () => {
      await ajouter(donnees).expect(400);
    });
  }

  it('« estCorrecte » doit valoir true, pas "true"', async () => {
    await ajouter(qcm([{ texte: 'A', estCorrecte: 'true' }, { texte: 'B', estCorrecte: true }])).expect(201);
  });

  it('supprimer une question : 204, puis 404', async () => {
    const { body } = await ajouter(QUESTIONS[3]).expect(201);
    await createur.delete(`${API}/createur/questions/${body.id}`).expect(204);
    await createur.delete(`${API}/createur/questions/${body.id}`).expect(404);
  });

  it("404 : supprimer la question d'un autre créateur", async () => {
    const { body } = await ajouter(QUESTIONS[4]).expect(201);
    await autreCreateur.delete(`${API}/createur/questions/${body.id}`).expect(404);
  });
});

describe('Publication directe et vérification automatique (RG-01 à RG-04)', () => {
  it('409 : publier avec moins de 5 questions ; la vérification dit quoi corriger', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 4) });
    const { body: verif } = await createur.get(`${API}/createur/quiz/${quiz.id}/verification`).expect(200);
    assert.ok(verif.problemes.some((p) => /au moins 5 questions/.test(p)));
    const res = await createur.post(`${API}/createur/quiz/${quiz.id}/publier`).expect(409);
    assert.equal(res.body.code, 'VERIFICATION');
    assert.match(res.body.erreur, /au moins 5 questions/);
  });

  it('refuse un langage inapproprié ou des énoncés en double', async () => {
    const grossier = await creerBrouillon(createur, {
      titre: 'Quiz de merdeux',
      questions: [...QUESTIONS.slice(0, 4), { ...QUESTIONS[0] }],
    });
    const { body } = await createur.post(`${API}/createur/quiz/${grossier.id}/publier`).expect(409);
    assert.match(body.erreur, /langage inapproprié/);
    assert.match(body.erreur, /même énoncé que la question 1/);
    // « conception » ou « technique » ne sont pas des insultes : on compare mot par mot
    const propre = await creerBrouillon(createur, { titre: 'Conception et technique', description: 'Une analyse détaillée' });
    await createur.post(`${API}/createur/quiz/${propre.id}/publier`).expect(200);
  });

  it('publié tout de suite, sans administration : public, jouable, plus modifiable', async () => {
    const quiz = await creerBrouillon(createur);
    const res = await createur.post(`${API}/createur/quiz/${quiz.id}/publier`).expect(200);
    assert.equal(res.body.statut, 'PUBLIE');
    assert.equal(res.body.mode, 'PUBLIC');
    assert.ok(res.body.publieLe);
    await createur.get(`${API}/quiz/${quiz.id}`).expect(200);

    await createur.patch(`${API}/createur/quiz/${quiz.id}`).send({ titre: 'Trop tard' }).expect(409);
    await createur.post(`${API}/createur/quiz/${quiz.id}/questions`).send(QUESTIONS[0]).expect(409);
    await createur.delete(`${API}/createur/questions/${quiz.questions[0].id}`).expect(404);
    await createur.delete(`${API}/createur/quiz/${quiz.id}`).expect(409);
    await createur.post(`${API}/createur/quiz/${quiz.id}/publier`).expect(409);
  });

  it('l’ancienne adresse « soumettre » publie aussi, après la même vérification', async () => {
    const quiz = await creerBrouillon(createur);
    const res = await createur.post(`${API}/createur/quiz/${quiz.id}/soumettre`).expect(200);
    assert.equal(res.body.statut, 'PUBLIE');
  });

  it('supprimer un brouillon : 204, puis 404', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 1) });
    await createur.delete(`${API}/createur/quiz/${quiz.id}`).expect(204);
    await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(404);
  });
});

describe('Anti-IDOR et identifiants', () => {
  it("404 (et pas 403) sur le quiz d'un autre créateur", async () => {
    const quiz = await creerBrouillon(createur, { questions: [] });
    await autreCreateur.get(`${API}/createur/quiz/${quiz.id}`).expect(404);
    await autreCreateur.patch(`${API}/createur/quiz/${quiz.id}`).send({ titre: 'Piraté' }).expect(404);
    await autreCreateur.delete(`${API}/createur/quiz/${quiz.id}`).expect(404);
    await autreCreateur.post(`${API}/createur/quiz/${quiz.id}/questions`).send(QUESTIONS[0]).expect(404);
  });

  it("la liste ne montre que mes quiz", async () => {
    const res = await autreCreateur.get(`${API}/createur/quiz`).expect(200);
    assert.deepEqual(res.body, []);
  });

  it('400 pour un identifiant mal formé', async () => {
    const res = await createur.get(`${API}/createur/quiz/abc`).expect(400);
    assert.equal(res.body.erreur, 'Identifiant invalide');
  });

  it('le créateur voit ses bonnes réponses', async () => {
    const quiz = await creerBrouillon(createur, { questions: QUESTIONS.slice(0, 1) });
    const res = await createur.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    assert.equal(res.body.questions[0].reponses.filter((r) => r.estCorrecte).length, 1);
  });
});
