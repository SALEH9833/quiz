import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, MOT_DE_PASSE, UUID_INCONNU, creerCompte, creerBrouillon, invite, viderBase, fermerConnexions } from './aide/api.js';
import { boiteDeTest } from '../src/courriel.js';

// Un e-mail envoyé sans attendre : on le guette quelques instants
async function attendre(condition) {
  for (let i = 0; i < 50 && !condition(); i++) await new Promise((r) => setTimeout(r, 20));
}

let admin;
let createur;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
});
after(fermerConnexions);

async function quizPublie() {
  const quiz = await creerBrouillon(createur);
  await createur.post(`${API}/createur/quiz/${quiz.id}/publier`).expect(200);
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
    const quiz = await quizPublie();
    const res = await admin.get(`${API}/admin/quiz?statut=PUBLIE`).expect(200);
    assert.ok(res.body.some((q) => q.id === quiz.id && q.mode === 'PUBLIC'));
    assert.ok(res.body.every((q) => q.statut === 'PUBLIE'));
    await admin.get(`${API}/admin/quiz?statut=PIRATE`).expect(400);
  });

  it('relit le quiz complet, bonnes réponses comprises ; 404 sinon', async () => {
    const quiz = await quizPublie();
    const res = await admin.get(`${API}/admin/quiz/${quiz.id}`).expect(200);
    assert.equal(res.body.questions.length, 5);
    assert.ok('estCorrecte' in res.body.questions[0].reponses[0]);
    await admin.get(`${API}/admin/quiz/${UUID_INCONNU}`).expect(404);
  });
});

describe('Modération après coup (BF-A01, BF-A02, RG-01)', () => {
  for (const decision of ['constructor', 'toString', '__proto__', '', 42, 'valider', 'refuser', 'publier']) {
    it(`400 pour la décision ${JSON.stringify(decision)}`, async () => {
      const quiz = await quizPublie();
      await decider(quiz.id, { decision }).expect(400);
    });
  }

  it('retirer exige un motif de 5 à 500 caractères', async () => {
    const quiz = await quizPublie();
    await decider(quiz.id, { decision: 'retirer' }).expect(400);
    await decider(quiz.id, { decision: 'retirer', motif: '  ok  ' }).expect(400);
    await decider(quiz.id, { decision: 'retirer', motif: 'x'.repeat(501) }).expect(400);
  });

  it('cycle complet : retiré (le professeur est prévenu) → corrigé → republié par le professeur', async () => {
    const quiz = await quizPublie();
    boiteDeTest.length = 0;
    const retrait = await decider(quiz.id, { decision: 'retirer', motif: '  Variez les questions.  ' }).expect(200);
    assert.equal(retrait.body.statut, 'REFUSE');
    assert.equal(retrait.body.motifRefus, 'Variez les questions.');
    await attendre(() => boiteDeTest.length > 0);
    assert.match(boiteDeTest.at(-1).texte, /Variez les questions/);

    await createur.get(`${API}/quiz/${quiz.id}`).expect(404);           // plus dans le catalogue
    const liste = await createur.get(`${API}/createur/quiz`).expect(200);
    assert.equal(liste.body.find((q) => q.id === quiz.id).motifRefus, 'Variez les questions.');

    const corrige = await createur.patch(`${API}/createur/quiz/${quiz.id}`).send({ titre: 'Titre corrigé' }).expect(200);
    assert.equal(corrige.body.statut, 'BROUILLON');

    const republie = await createur.post(`${API}/createur/quiz/${quiz.id}/publier`).expect(200);
    assert.equal(republie.body.statut, 'PUBLIE');
    assert.equal(republie.body.motifRefus, null);                          // l'ancien motif est effacé
    assert.ok(republie.body.publieLe);
  });

  it('dépublier puis archiver', async () => {
    const quiz = await quizPublie();
    const depublie = await decider(quiz.id, { decision: 'depublier' }).expect(200);
    assert.equal(depublie.body.statut, 'BROUILLON');
    assert.equal(depublie.body.publieLe, null);
    await decider(quiz.id, { decision: 'archiver' }).expect(409);         // seul un PUBLIE s'archive
  });

  it('409 : retirer un brouillon', async () => {
    const quiz = await creerBrouillon(createur);
    await decider(quiz.id, { decision: 'retirer', motif: 'Pas encore publié' }).expect(409);
  });

  it('404 pour un quiz inconnu', async () => {
    await decider(UUID_INCONNU, { decision: 'archiver' }).expect(404);
  });
});

describe('Créer un compte (BF-A04)', () => {
  it('crée un professeur sans mot de passe, envoie le lien d’activation et le rend à l’admin', async () => {
    boiteDeTest.length = 0;
    const res = await admin.post(`${API}/admin/utilisateurs`)
      .send({ pseudo: 'nouveau_prof', email: 'Nouveau.Prof@exemple.com', role: 'CREATEUR' }).expect(201);
    assert.equal(res.body.utilisateur.role, 'CREATEUR');
    assert.equal(res.body.utilisateur.email, 'nouveau.prof@exemple.com');
    assert.match(res.body.lien, /\/activer\//);
    assert.equal(boiteDeTest.at(-1).a, 'nouveau.prof@exemple.com');
    assert.match(boiteDeTest.at(-1).texte, /compte professeur/);

    // Le lien permet de choisir son mot de passe, puis de se connecter
    const jeton = res.body.lien.split('/').pop();
    await invite().post(`${API}/comptes/reinitialiser`).send({ jeton, nouveauMotDePasse: MOT_DE_PASSE }).expect(204);
    await invite().post(`${API}/comptes/connexion`).send({ email: 'nouveau.prof@exemple.com', motDePasse: MOT_DE_PASSE }).expect(200);
  });

  it('un élève reçoit le lien de bienvenue ; 409 si le pseudo ou l’e-mail existe ; 400 si invalide', async () => {
    const res = await admin.post(`${API}/admin/utilisateurs`).send({ pseudo: 'nouvel_eleve', email: 'eleve.neuf@exemple.com' }).expect(201);
    assert.equal(res.body.utilisateur.role, 'JOUEUR');
    assert.match(res.body.lien, /\/bienvenue\//);
    await admin.post(`${API}/admin/utilisateurs`).send({ pseudo: 'nouvel_eleve', email: 'autre@exemple.com' }).expect(409);
    await admin.post(`${API}/admin/utilisateurs`).send({ pseudo: 'x', email: 'a@b.co' }).expect(400);
    await admin.post(`${API}/admin/utilisateurs`).send({ pseudo: 'bon_pseudo', email: 'pas-un-email' }).expect(400);
    await admin.post(`${API}/admin/utilisateurs`).send({ pseudo: 'bon_pseudo', email: 'b@exemple.com', role: 'ROI' }).expect(400);
    await createur.post(`${API}/admin/utilisateurs`).send({ pseudo: 'pirate', email: 'p@exemple.com' }).expect(403);
  });
});
