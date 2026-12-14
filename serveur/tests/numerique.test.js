// Question « Numérique » : l'élève tape un nombre, juste s'il est dans la marge
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, invite, creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions, QUESTIONS,
} from './aide/api.js';
import { dansLaMarge, lireNombre } from '../src/nombre.js';

const NUM = (enonce, valeur, marge) => ({ type: 'NUMERIQUE', enonce, marge, reponses: [{ texte: valeur }] });
const NUMS = [
  NUM('Quel port utilise HTTPS ?', '443'),
  NUM('Combien vaut pi, à 0,01 près ?', '3,14', '0.01'),
  NUM('Combien de bits dans un octet ?', '8', 0),
  NUM('0.1 + 0.2 = ?', '0.3'),
  NUM('Température de fusion de la glace en °C ?', '-0', 1),
];

let createur;
let admin;
let quiz;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
  quiz = await creerQuizPublie(createur, admin, { questions: NUMS, titre: 'Numérique' });
});
after(fermerConnexions);

describe('Numérique : lire et comparer un nombre', () => {
  it('accepte la virgule, le point, les espaces et le signe', () => {
    assert.equal(lireNombre('3,14'), 3.14);
    assert.equal(lireNombre(' 1 000 '), 1000);
    assert.equal(lireNombre('-0,5'), -0.5);
    assert.equal(lireNombre(',5'), 0.5);
    assert.equal(lireNombre('٣٫١٤'), 3.14);                            // chiffres et virgule arabes
    assert.equal(lireNombre('٤٤٣'), 443);
    assert.equal(lireNombre('١٬٠٠٠'), 1000);
    assert.equal(lireNombre('+2.'), 2);
    for (const faux of ['', 'abc', '1,2,3', '1e3', '12a', '--1', 'Infinity', '9'.repeat(20)]) assert.equal(lireNombre(faux), null, faux);
  });

  it('juste dans la marge, faux en dehors ; 0.1 + 0.2 vaut bien 0.3', () => {
    assert.ok(dansLaMarge(3.145, 3.14, 0.01));
    assert.ok(dansLaMarge(3.15, 3.14, 0.01));
    assert.ok(!dansLaMarge(3.16, 3.14, 0.01));
    assert.ok(dansLaMarge(0.1 + 0.2, 0.3, 0));
    assert.ok(!dansLaMarge(null, 3, 1));
  });
});

describe('Numérique : créer la question', () => {
  it('une seule réponse, la valeur écrite avec un point, et la marge', async () => {
    const [port, pi] = quiz.questions;
    assert.equal(port.type, 'NUMERIQUE');
    assert.deepEqual(port.reponses.map((r) => [r.texte, r.estCorrecte]), [['443', true]]);
    assert.equal(port.marge, 0);
    assert.equal(pi.reponses[0].texte, '3.14');
    assert.equal(pi.marge, 0.01);
  });

  it('400 : pas un nombre, plusieurs réponses, marge négative ; les autres types n’ont pas de marge', async () => {
    const brouillon = await creerBrouillon(createur, { questions: [QUESTIONS[0]] });
    const ajouter = (q) => createur.post(`${API}/createur/quiz/${brouillon.id}/questions`).send(q);
    await ajouter(NUM('Texte ?', 'quarante-deux')).expect(400);
    await ajouter({ type: 'NUMERIQUE', enonce: 'Deux ?', reponses: [{ texte: '1' }, { texte: '2' }] }).expect(400);
    await ajouter(NUM('Marge ?', '10', '-1')).expect(400);
    await ajouter(NUM('Marge texte ?', '10', 'beaucoup')).expect(400);
    const { body: q } = await ajouter({ ...QUESTIONS[0], marge: 5 }).expect(201);
    assert.equal(q.marge, null);
  });
});

describe('Numérique : jouer', () => {
  async function jouer(textes) {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    let question = body.question;
    const resultats = [];
    while (question) {
      assert.deepEqual(question.reponses, []);           // la valeur attendue ne part jamais
      const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
        .send({ questionId: question.id, texte: textes[question.enonce] }).expect(200);
      resultats.push({ enonce: question.enonce, ...r });
      question = r.questionSuivante;
    }
    return { agent, partieId: body.partieId, par: Object.fromEntries(resultats.map((r) => [r.enonce, r])) };
  }

  it('juste dans la marge, faux en dehors, la correction donne la valeur et la marge', async () => {
    const { agent, partieId, par } = await jouer({
      [NUMS[0].enonce]: '443',
      [NUMS[1].enonce]: '3,1416',
      [NUMS[2].enonce]: '8,5',                 // marge 0 : faux
      [NUMS[3].enonce]: '0,3',
      [NUMS[4].enonce]: 'zéro',                // pas un nombre : faux
    });
    assert.equal(par[NUMS[0].enonce].correcte, true);
    assert.equal(par[NUMS[1].enonce].correcte, true);
    assert.deepEqual(par[NUMS[1].enonce].reponsesAcceptees, ['3.14']);
    assert.equal(par[NUMS[1].enonce].marge, 0.01);
    assert.equal(par[NUMS[2].enonce].correcte, false);
    assert.equal(par[NUMS[3].enonce].correcte, true);
    assert.equal(par[NUMS[4].enonce].correcte, false);

    const { body: detail } = await agent.get(`${API}/parties/${partieId}/resultat`).expect(200);
    const q = detail.questions.find((x) => x.enonce === NUMS[2].enonce);
    assert.equal(q.texteSaisi, '8,5');
    assert.equal(q.marge, 0);
  });

  it('400 : des identifiants de réponses au lieu du nombre', async () => {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    const q = quiz.questions.find((x) => x.id === body.question.id);
    await agent.post(`${API}/parties/${body.partieId}/reponses`)
      .send({ questionId: q.id, reponseIds: [q.reponses[0].id] }).expect(400);
  });
});

describe('Numérique : session en direct', () => {
  it('la valeur reste cachée pendant la question, puis apparaît avec la marge', async () => {
    const { body: s } = await createur.post(`${API}/createur/sessions`).send({ quizId: quiz.id, ordreAleatoire: false }).expect(201);
    const eleve = invite();
    await eleve.post(`${API}/sessions/${s.code}/participants`).send({ participant: 'Élève 1' })
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36').expect(201);
    await createur.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const partieId = (await eleve.post(`${API}/sessions/participant/commencer`).expect(201)).body.partieId;

    const { body: hote } = await createur.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.deepEqual(hote.direct.question.reponses, []);
    assert.equal(hote.direct.question.marge, undefined);
    await eleve.post(`${API}/parties/${partieId}/reponses`).send({ questionId: hote.direct.question.id, texte: '443' }).expect(200);

    const apres = (await eleve.get(`${API}/sessions/participant/direct`).expect(200)).body.direct;
    assert.equal(apres.phase, 'CORRECTION');
    assert.equal(apres.moi.correcte, true);
    assert.equal(apres.moi.texte, '443');
    assert.deepEqual(apres.question.reponses.map((r) => [r.texte, r.choisiePar]), [['443', 1]]);
    assert.equal(apres.question.marge, 0);
  });
});
