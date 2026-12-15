import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {
  API, UUID_INCONNU, invite, creerCompte, creerBrouillon, creerQuizPublie, bonnesReponses, reculerChrono,
  viderBase, fermerConnexions, requete, QUESTIONS,
} from './aide/api.js';

let quiz;          // publié, 5 questions, 20 s par question
let brouillon;
let admin;
let createur;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
  quiz = await creerQuizPublie(createur, admin);
  brouillon = await creerBrouillon(createur);
});
after(fermerConnexions);

const demarrer = (agent) => agent.post(`${API}/parties`).send({ quizId: quiz.id });
const repondre = (agent, partieId, questionId, reponseIds) =>
  agent.post(`${API}/parties/${partieId}/reponses`).send({ questionId, reponseIds });

// Joue toute la partie ; choisir(question) renvoie les réponses à envoyer
async function jouer(agent, choisir = (q) => bonnesReponses(quiz, q.id)) {
  const { body: debut } = await demarrer(agent).expect(201);
  let question = debut.question;
  let dernier;
  while (question) {
    ({ body: dernier } = await repondre(agent, debut.partieId, question.id, choisir(question)).expect(200));
    question = dernier.questionSuivante;
  }
  return { partieId: debut.partieId, fin: dernier };
}

describe('Démarrer (BF-P04, BNF-03)', () => {
  it('l’ordre des questions change d’une partie à l’autre, mais reste stable dans une partie', async () => {
    const premieres = new Set();
    for (let i = 0; i < 8; i++) {
      const { body } = await demarrer(invite()).expect(201);
      premieres.add(body.question.id);
    }
    assert.ok(premieres.size > 1, 'toutes les parties commencent par la même question');

    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    const { body: etat } = await agent.get(`${API}/parties/${body.partieId}`).expect(200);
    assert.equal(etat.question.id, body.question.id);            // recharger : même question
  });

  it('201 : première question, sans les bonnes réponses', async () => {
    const res = await demarrer(invite()).expect(201);
    assert.equal(res.body.tempsRestant, 20);
    assert.equal(res.body.question.position, 1);
    assert.equal(res.body.question.nombreQuestions, 5);
    const attendue = quiz.questions.find((q) => q.id === res.body.question.id);
    assert.equal(res.body.question.reponses.length, attendue.reponses.length);
    assert.doesNotMatch(JSON.stringify(res.body), /estCorrecte|est_correcte|explication/);
    assert.match(res.headers['set-cookie'].join(';'), /partie=.*HttpOnly/);
  });

  it('404 pour un quiz non publié ou inconnu, 400 pour un id mal formé', async () => {
    await invite().post(`${API}/parties`).send({ quizId: brouillon.id }).expect(404);
    await invite().post(`${API}/parties`).send({ quizId: UUID_INCONNU }).expect(404);
    await invite().post(`${API}/parties`).send({ quizId: 'abc' }).expect(400);
    await invite().post(`${API}/parties`).send({}).expect(400);
  });

  it('recharger la page ne relance pas le chrono', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    await reculerChrono(body.partieId, 8.5);
    const etat = await agent.get(`${API}/parties/${body.partieId}`).expect(200);
    assert.equal(etat.body.question.id, body.question.id);
    assert.equal(etat.body.tempsRestant, 11);
    assert.deepEqual(etat.body.quiz, { id: quiz.id, titre: 'Les bases de JavaScript' });
  });
});

describe('Temps propre à chaque question', () => {
  it('le chrono de chaque question suit son temps', async () => {
    const temps = [10, 15, 20, 25, 30];
    const varie = await creerQuizPublie(createur, admin, { questions: QUESTIONS.map((q, i) => ({ ...q, temps: temps[i] })), titre: 'Temps variés' });
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: varie.id }).expect(201);
    const tempsDe = (id) => varie.questions.find((q) => q.id === id).temps;
    assert.equal(body.tempsRestant, tempsDe(body.question.id));
    let question = body.question;
    while (question) {
      const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: bonnesReponses(varie, question.id) }).expect(200);
      question = r.questionSuivante;
      if (question) assert.equal(r.tempsRestant, tempsDe(question.id));
    }
  });
});

describe('Répondre et calcul du score (RG-10 à RG-13)', () => {
  it('bonne réponse : 100 points + bonus de rapidité', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    await reculerChrono(body.partieId, 10.5);                 // reste 9 s sur 20
    const res = await repondre(agent, body.partieId, body.question.id, bonnesReponses(quiz, body.question.id)).expect(200);
    assert.equal(res.body.correcte, true);
    assert.equal(res.body.points, 100 + Math.round((50 * 9) / 20));   // 123
    assert.equal(res.body.score, 123);
    assert.deepEqual([...res.body.bonnesReponses].sort(), [...bonnesReponses(quiz, body.question.id)].sort());   // l'ordre ne compte pas
    assert.equal(res.body.explication, quiz.questions.find((q) => q.id === body.question.id).explication);
    assert.equal(res.body.questionSuivante.position, 2);
    assert.equal(res.body.tempsRestant, 20);
  });

  it('mauvaise réponse ou aucune réponse : 0 point', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    const mauvaise = body.question.reponses.find((r) => !bonnesReponses(quiz, body.question.id).includes(r.id));
    const res = await repondre(agent, body.partieId, body.question.id, [mauvaise.id]).expect(200);
    assert.equal(res.body.correcte, false);
    assert.equal(res.body.points, 0);

    const vide = await repondre(agent, body.partieId, res.body.questionSuivante.id, []).expect(200);
    assert.equal(vide.body.points, 0);
  });

  it('QCM multiple : une bonne réponse sur deux = 0 point (RG-11)', async () => {
    const { fin, partieId } = await jouer(invite(), (q) => {
      const bonnes = bonnesReponses(quiz, q.id);
      return q.type === 'QCM_MULTIPLE' ? bonnes.slice(0, 1) : bonnes;
    });
    assert.equal(fin.terminee, true);
    const { rows } = await requete(
      `SELECT rj.correcte, rj.points FROM reponse_jouee rj JOIN question q ON q.id = rj.question_id
       WHERE rj.partie_id = $1 AND q.type = 'QCM_MULTIPLE'`, [partieId]);
    assert.deepEqual(rows, [{ correcte: false, points: 0 }]);
  });

  it('QCM multiple : toutes les bonnes + une mauvaise = 0 point (RG-11)', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    // L'ordre est tiré au hasard : on passe les questions jusqu'au QCM multiple
    let multiple = body.question;
    while (multiple.type !== 'QCM_MULTIPLE') {
      ({ body: { questionSuivante: multiple } } = await repondre(agent, body.partieId, multiple.id, []).expect(200));
    }
    const toutes = multiple.reponses.map((x) => x.id);
    const res = await repondre(agent, body.partieId, multiple.id, toutes).expect(200);
    assert.equal(res.body.points, 0);
  });

  it('hors temps (+1 s de tolérance) : 0 point même si c’est juste (RG-12)', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    await reculerChrono(body.partieId, 21.5);
    const res = await repondre(agent, body.partieId, body.question.id, bonnesReponses(quiz, body.question.id)).expect(200);
    assert.equal(res.body.horsTemps, true);
    assert.equal(res.body.correcte, false);
    assert.equal(res.body.points, 0);
  });

  it('dans la tolérance réseau : la réponse compte, sans bonus', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    await reculerChrono(body.partieId, 20.5);
    const res = await repondre(agent, body.partieId, body.question.id, bonnesReponses(quiz, body.question.id)).expect(200);
    assert.equal(res.body.horsTemps, false);
    assert.equal(res.body.points, 100);
  });

  it('409 : répondre deux fois à la même question, ou à une autre que celle en cours', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    const { body: r } = await repondre(agent, body.partieId, body.question.id, []).expect(200);
    await repondre(agent, body.partieId, body.question.id, []).expect(409);
    const pasEnCours = quiz.questions.find((q) => q.id !== body.question.id && q.id !== r.questionSuivante.id);
    await repondre(agent, body.partieId, pasEnCours.id, []).expect(409);
  });

  it('deux envois simultanés : un seul est compté', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    const bonnes = bonnesReponses(quiz, body.question.id);
    const statuts = (await Promise.all([
      repondre(agent, body.partieId, body.question.id, bonnes),
      repondre(agent, body.partieId, body.question.id, bonnes),
    ])).map((r) => r.status).sort();
    assert.deepEqual(statuts, [200, 409]);
  });

  it('400 : réponses invalides', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    const id = body.question.reponses[0].id;
    const autreQuestion = quiz.questions.find((q) => q.id !== body.question.id).reponses[0].id;
    await repondre(agent, body.partieId, body.question.id, 'pas-un-tableau').expect(400);
    await repondre(agent, body.partieId, body.question.id, [id, id]).expect(400);
    await repondre(agent, body.partieId, body.question.id, ['abc']).expect(400);
    await repondre(agent, body.partieId, body.question.id, [autreQuestion]).expect(400);
    await repondre(agent, body.partieId, body.question.id, Array(7).fill(id)).expect(400);
  });

  it('409 : répondre à une partie terminée', async () => {
    const agent = invite();
    const { partieId } = await jouer(agent);
    await repondre(agent, partieId, quiz.questions[0].id, []).expect(409);
  });
});

describe('Résultat et partage (BF-P06, BF-P07, RG-15)', () => {
  it('409 avant la fin : la correction reste cachée', async () => {
    const agent = invite();
    const { body } = await demarrer(agent).expect(201);
    await agent.get(`${API}/parties/${body.partieId}/resultat`).expect(409);
  });

  it('après la fin : correction complète, puis partage public sans e-mail', async () => {
    const agent = invite();
    const { partieId, fin } = await jouer(agent);
    assert.ok(fin.score >= 5 * 100 && fin.score <= 5 * 150);

    const { body: resultat } = await agent.get(`${API}/parties/${partieId}/resultat`).expect(200);
    assert.equal(resultat.bonnesReponses, 5);
    assert.equal(resultat.quizId, quiz.id);
    assert.equal(resultat.nombreQuestions, 5);
    assert.equal(resultat.score, fin.score);
    assert.equal(resultat.questions.length, 5);
    assert.ok(resultat.questions.every((q) => q.reponses.some((r) => r.choisie && r.estCorrecte)));
    assert.match(resultat.jetonPartage, /^[A-Za-z0-9_-]{22}$/);

    const { body: partage } = await invite().get(`${API}/partages/${resultat.jetonPartage}`).expect(200);
    assert.equal(partage.joueur, 'Invité');
    assert.equal(partage.quizId, quiz.id);
    assert.equal(partage.score, fin.score);
    assert.equal(partage.bonnesReponses, 5);
    assert.doesNotMatch(JSON.stringify(partage), /@|email|partieId/);
  });

  it('404 pour un partage inconnu, mal formé, ou une partie pas finie', async () => {
    await invite().get(`${API}/partages/inconnu`).expect(404);
    await invite().get(`${API}/partages/${'a'.repeat(40)}`).expect(404);
    const { rows: [enCours] } = await requete('SELECT jeton_partage FROM partie WHERE terminee_le IS NULL LIMIT 1');
    await invite().get(`${API}/partages/${enCours.jeton_partage}`).expect(404);
  });
});

describe('Anti-IDOR sur les parties', () => {
  it("la partie d'un invité : 404 pour un autre navigateur", async () => {
    const { body } = await demarrer(invite()).expect(201);
    const intrus = invite();
    await intrus.get(`${API}/parties/${body.partieId}`).expect(404);
    await repondre(intrus, body.partieId, body.question.id, []).expect(404);
    await intrus.get(`${API}/parties/${body.partieId}/resultat`).expect(404);
  });

  it("la partie d'un joueur : 404 pour un autre joueur", async () => {
    const { agent: joueur } = await creerCompte();
    const { agent: autre } = await creerCompte();
    const { body } = await demarrer(joueur).expect(201);
    await joueur.get(`${API}/parties/${body.partieId}`).expect(200);
    await autre.get(`${API}/parties/${body.partieId}`).expect(404);
  });

  it('le cookie de partie doit être signé ET avoir la bonne audience', async () => {
    const { body } = await demarrer(invite()).expect(201);
    const url = `${API}/parties/${body.partieId}`;
    const signer = (options) => jwt.sign({ pid: body.partieId }, process.env.JWT_SECRET, { algorithm: 'HS256', ...options });

    await invite().get(url).set('Cookie', `partie=${signer({ audience: 'partie' })}`).expect(200);   // témoin
    await invite().get(url).set('Cookie', `partie=${signer({})}`).expect(404);                       // sans audience
    await invite().get(url).set('Cookie', `partie=${signer({ audience: 'session' })}`).expect(404);
    await invite().get(url).set('Cookie', 'partie=nimporte.quoi.ici').expect(404);
  });

  it('404 pour une partie inconnue, 400 pour un id mal formé', async () => {
    await invite().get(`${API}/parties/${UUID_INCONNU}`).expect(404);
    await invite().get(`${API}/parties/abc`).expect(400);
  });
});

describe('Classement (BF-P08, RG-14)', () => {
  it('meilleure partie par joueur ; ni invités, ni scores retirés, ni comptes désactivés', async () => {
    await requete('DELETE FROM partie WHERE joueur_id IS NOT NULL');

    const alice = await creerCompte();
    const bob = await creerCompte();
    const triche = await creerCompte();
    const desactive = await creerCompte();

    await jouer(alice.agent, () => []);                          // 0 point
    const { fin: meilleure } = await jouer(alice.agent);         // la meilleure d'Alice
    await jouer(bob.agent, (q) => (q.position <= 2 ? bonnesReponses(quiz, q.id) : []));
    const { partieId: partieTriche } = await jouer(triche.agent);
    await jouer(desactive.agent);
    await jouer(invite());                                       // invité : jamais classé

    await requete('UPDATE partie SET retiree_du_classement = true WHERE id = $1', [partieTriche]);
    await requete('UPDATE utilisateur SET actif = false WHERE id = $1', [desactive.utilisateur.id]);

    const { body } = await invite().get(`${API}/quiz/${quiz.id}/classement`).expect(200);
    assert.equal(body.quiz, 'Les bases de JavaScript');
    assert.deepEqual(body.classement.map((l) => [l.rang, l.pseudo]), [
      [1, alice.utilisateur.pseudo],
      [2, bob.utilisateur.pseudo],
    ]);
    assert.equal(body.classement[0].score, meilleure.score);
    assert.equal(body.classement[0].bonnesReponses, 5);
    assert.equal(body.classement[0].nombreQuestions, 5);
    assert.ok(body.classement[0].termineeLe);
  });

  it('404 pour un quiz non publié', async () => {
    await invite().get(`${API}/quiz/${brouillon.id}/classement`).expect(404);
  });
});
