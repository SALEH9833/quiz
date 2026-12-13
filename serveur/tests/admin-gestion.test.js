import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, UUID_INCONNU, MOT_DE_PASSE, invite, creerCompte, creerBrouillon, creerQuizPublie, bonnesReponses,
  viderBase, fermerConnexions, requete,
} from './aide/api.js';

let admin;
let adminInfo;
let createur;
let quiz;          // publié

before(async () => {
  await viderBase();
  ({ agent: admin, utilisateur: adminInfo } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
  quiz = await creerQuizPublie(createur, admin);
});
after(fermerConnexions);

// Joue une partie ; nbBonnes = nombre de questions réussies (les premières)
async function jouer(agent, quizJoue, nbBonnes = 5) {
  const { body } = await agent.post(`${API}/parties`).send({ quizId: quizJoue.id }).expect(201);
  let question = body.question;
  let fin;
  while (question) {
    const choix = question.ordre <= nbBonnes ? bonnesReponses(quizJoue, question.id) : [];
    ({ body: fin } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: choix }).expect(200));
    question = fin.questionSuivante;
  }
  return { partieId: body.partieId, score: fin.score };
}

describe('Accès', () => {
  it('toutes les nouvelles routes admin : 401 invité, 403 créateur', async () => {
    const routes = [
      ['post', '/admin/categories'], ['delete', `/admin/categories/${UUID_INCONNU}`],
      ['get', '/admin/utilisateurs'], ['patch', `/admin/utilisateurs/${UUID_INCONNU}`],
      ['get', '/admin/tableau-de-bord'], ['patch', `/admin/parties/${UUID_INCONNU}`],
    ];
    for (const [methode, route] of routes) {
      await invite()[methode](`${API}${route}`).expect(401);
      await createur[methode](`${API}${route}`).expect(403);
    }
  });
});

describe('Catégories (BF-A03)', () => {
  it('créer : 201, nom nettoyé, visible publiquement', async () => {
    const res = await admin.post(`${API}/admin/categories`).send({ nom: '  Bases de données  ' }).expect(201);
    assert.equal(res.body.nom, 'Bases de données');
    const { body } = await invite().get(`${API}/categories`).expect(200);
    assert.ok(body.some((c) => c.id === res.body.id));
  });

  it('400 pour un nom invalide, 409 pour un doublon', async () => {
    await admin.post(`${API}/admin/categories`).send({}).expect(400);
    await admin.post(`${API}/admin/categories`).send({ nom: 'x' }).expect(400);
    await admin.post(`${API}/admin/categories`).send({ nom: 'x'.repeat(51) }).expect(400);
    await admin.post(`${API}/admin/categories`).send({ nom: 42 }).expect(400);
    await admin.post(`${API}/admin/categories`).send({ nom: 'Bases de données' }).expect(409);
  });

  it('supprimer : 204, même utilisée (ses quiz passent dans « Sans catégorie ») ; 404 si inconnue', async () => {
    const { body } = await admin.post(`${API}/admin/categories`).send({ nom: 'Éphémère' }).expect(201);
    const { body: q } = await admin.post(`${API}/createur/quiz`).send({ titre: 'Rangé', niveau: 'FACILE', categorieId: body.id }).expect(201);
    await admin.delete(`${API}/admin/categories/${body.id}`).expect(204);
    await admin.delete(`${API}/admin/categories/${body.id}`).expect(404);
    const { body: apres } = await admin.get(`${API}/createur/quiz/${q.id}`).expect(200);
    assert.equal(apres.categorieId, null);
    await admin.delete(`${API}/admin/categories/abc`).expect(400);
  });
});

describe('Utilisateurs (BF-A04)', () => {
  it('liste paginée, sans haché de mot de passe', async () => {
    const { body } = await admin.get(`${API}/admin/utilisateurs`).expect(200);
    assert.equal(body.page, 1);
    assert.equal(body.parPage, 20);
    assert.ok(body.total >= 2);
    assert.doesNotMatch(JSON.stringify(body), /motDePasse|mot_de_passe|\$2[aby]\$/);
    const leCreateur = body.utilisateurs.find((u) => u.role === 'CREATEUR');
    assert.equal(leCreateur.nombreQuiz, 1);
  });

  it('filtre par rôle et recherche (pseudo ou e-mail)', async () => {
    const { utilisateur } = await creerCompte();
    const parRole = await admin.get(`${API}/admin/utilisateurs?role=ADMIN`).expect(200);
    assert.ok(parRole.body.utilisateurs.every((u) => u.role === 'ADMIN'));
    const parPseudo = await admin.get(`${API}/admin/utilisateurs?q=${utilisateur.pseudo.toUpperCase()}`).expect(200);
    assert.deepEqual(parPseudo.body.utilisateurs.map((u) => u.id), [utilisateur.id]);
    const parEmail = await admin.get(`${API}/admin/utilisateurs?q=exemple.com`).expect(200);
    assert.equal(parEmail.body.total, parEmail.body.utilisateurs.length);
    assert.equal((await admin.get(`${API}/admin/utilisateurs?q=%25`).expect(200)).body.total, 0);
  });

  it('400 : rôle inconnu, page invalide, paramètre en double', async () => {
    await admin.get(`${API}/admin/utilisateurs?role=ROI`).expect(400);
    await admin.get(`${API}/admin/utilisateurs?page=0`).expect(400);
    await admin.get(`${API}/admin/utilisateurs?role=ADMIN&role=JOUEUR`).expect(400);
  });

  it('promouvoir un joueur en créateur : il accède tout de suite à son espace', async () => {
    const { agent, utilisateur } = await creerCompte();
    await agent.get(`${API}/createur/quiz`).expect(403);
    const res = await admin.patch(`${API}/admin/utilisateurs/${utilisateur.id}`).send({ role: 'CREATEUR' }).expect(200);
    assert.equal(res.body.role, 'CREATEUR');
    assert.equal(res.body.actif, true);
    await agent.get(`${API}/createur/quiz`).expect(200);
  });

  it('désactiver un compte le déconnecte (RG-17), le réactiver lui rend l’accès', async () => {
    const { agent, utilisateur } = await creerCompte();
    await admin.patch(`${API}/admin/utilisateurs/${utilisateur.id}`).send({ actif: false }).expect(200);
    assert.equal((await agent.get(`${API}/comptes/moi`)).body, null);
    await invite().post(`${API}/comptes/connexion`).send({ email: utilisateur.email, motDePasse: MOT_DE_PASSE }).expect(401);

    await admin.patch(`${API}/admin/utilisateurs/${utilisateur.id}`).send({ actif: true }).expect(200);
    assert.equal((await agent.get(`${API}/comptes/moi`)).body.id, utilisateur.id);
  });

  it('400 pour des valeurs invalides, 404 inconnu, 409 sur soi-même', async () => {
    const { utilisateur } = await creerCompte();
    const url = `${API}/admin/utilisateurs/${utilisateur.id}`;
    await admin.patch(url).send({}).expect(400);
    await admin.patch(url).send({ role: 'ROI' }).expect(400);
    await admin.patch(url).send({ actif: 'false' }).expect(400);
    await admin.patch(`${API}/admin/utilisateurs/${UUID_INCONNU}`).send({ actif: false }).expect(404);
    await admin.patch(`${API}/admin/utilisateurs/${adminInfo.id}`).send({ role: 'JOUEUR' }).expect(409);
    await admin.patch(`${API}/admin/utilisateurs/${adminInfo.id.toUpperCase()}`).send({ actif: false }).expect(409);
  });
});

describe('Scores frauduleux (BF-A06) et classements (BF-P08)', () => {
  it('retirer un score le sort des classements ; le remettre l’y replace', async () => {
    await requete('DELETE FROM partie');
    const second = await creerQuizPublie(createur, admin, { titre: 'Deuxième quiz' });
    const alice = await creerCompte();
    const bob = await creerCompte();

    await jouer(alice.agent, quiz, 5);
    await jouer(alice.agent, quiz, 1);                  // moins bien : seule la meilleure compte
    await jouer(alice.agent, second, 2);
    const { partieId: triche } = await jouer(bob.agent, quiz, 5);
    await jouer(bob.agent, second, 5);
    await jouer(invite(), quiz, 5);                     // invité : jamais classé

    const general = async () => (await invite().get(`${API}/classement`).expect(200)).body;
    const avant = await general();
    assert.deepEqual(avant.map((l) => [l.rang, l.pseudo, l.quizJoues]),
      [[1, bob.utilisateur.pseudo, 2], [2, alice.utilisateur.pseudo, 2]]);

    const res = await admin.patch(`${API}/admin/parties/${triche}`).send({ retireeDuClassement: true }).expect(200);
    assert.equal(res.body.retireeDuClassement, true);

    const apres = await general();
    assert.deepEqual(apres.map((l) => [l.pseudo, l.quizJoues]),
      [[alice.utilisateur.pseudo, 2], [bob.utilisateur.pseudo, 1]]);
    const { body: parQuiz } = await invite().get(`${API}/quiz/${quiz.id}/classement`).expect(200);
    assert.deepEqual(parQuiz.classement.map((l) => l.pseudo), [alice.utilisateur.pseudo]);

    await admin.patch(`${API}/admin/parties/${triche}`).send({ retireeDuClassement: false }).expect(200);
    assert.equal((await general())[0].pseudo, bob.utilisateur.pseudo);
  });

  it('un quiz archivé ne compte plus dans le classement général', async () => {
    await requete('DELETE FROM partie');
    const archive = await creerQuizPublie(createur, admin, { titre: 'Bientôt archivé' });
    const { agent, utilisateur } = await creerCompte();
    await jouer(agent, archive, 5);
    assert.equal((await invite().get(`${API}/classement`)).body[0].pseudo, utilisateur.pseudo);
    await admin.patch(`${API}/admin/quiz/${archive.id}`).send({ decision: 'archiver' }).expect(200);
    assert.deepEqual((await invite().get(`${API}/classement`)).body, []);
  });

  it('lister les parties d’un quiz : meilleurs scores d’abord, invités et retirées compris', async () => {
    await requete('DELETE FROM partie');
    const { agent, utilisateur } = await creerCompte();
    const { partieId } = await jouer(agent, quiz, 5);
    await jouer(invite(), quiz, 2);
    await admin.patch(`${API}/admin/parties/${partieId}`).send({ retireeDuClassement: true }).expect(200);

    const { body } = await admin.get(`${API}/admin/parties?quizId=${quiz.id}`).expect(200);
    assert.equal(body.quiz.titre, 'Les bases de JavaScript');
    assert.deepEqual(body.parties.map((p) => [p.joueur, p.invite, p.retireeDuClassement]),
      [[utilisateur.pseudo, false, true], ['Invité', true, false]]);
    assert.doesNotMatch(JSON.stringify(body), /@/);

    await admin.get(`${API}/admin/parties`).expect(400);
    await admin.get(`${API}/admin/parties?quizId=${UUID_INCONNU}`).expect(404);
    await admin.get(`${API}/admin/parties?quizId=abc`).expect(400);
    await createur.get(`${API}/admin/parties?quizId=${quiz.id}`).expect(403);
  });

  it('400 sans booléen, 404 partie inconnue', async () => {
    await admin.patch(`${API}/admin/parties/${UUID_INCONNU}`).send({ retireeDuClassement: true }).expect(404);
    await admin.patch(`${API}/admin/parties/${UUID_INCONNU}`).send({ retireeDuClassement: 'oui' }).expect(400);
    await admin.patch(`${API}/admin/parties/${UUID_INCONNU}`).send({}).expect(400);
  });
});

describe('Tableau de bord (BF-A05)', () => {
  it('compte utilisateurs, quiz et parties, avec toutes les clés même à zéro', async () => {
    await creerBrouillon(createur, { questions: [] });
    const { body } = await admin.get(`${API}/admin/tableau-de-bord`).expect(200);

    const { rows: [u] } = await requete('SELECT count(*)::int AS n FROM utilisateur');
    assert.equal(body.utilisateurs.total, u.n);
    assert.deepEqual(Object.keys(body.utilisateurs.parRole).sort(), ['ADMIN', 'CREATEUR', 'JOUEUR']);
    assert.ok(body.utilisateurs.actifs <= body.utilisateurs.total);

    assert.deepEqual(Object.keys(body.quiz.parStatut).sort(), ['ARCHIVE', 'BROUILLON', 'PUBLIE', 'REFUSE', 'SOUMIS']);
    assert.equal(body.quiz.parStatut.REFUSE, 0);
    assert.ok(body.quiz.parStatut.BROUILLON >= 1);
    assert.equal(body.quiz.aValider, body.quiz.parStatut.SOUMIS);

    const { rows: [p] } = await requete('SELECT count(*)::int AS n FROM partie');
    assert.equal(body.parties.total, p.n);
    assert.equal(body.parties.septDerniersJours, p.n);
    for (const cle of ['terminees', 'invites', 'retirees']) assert.equal(typeof body.parties[cle], 'number');
  });
});
