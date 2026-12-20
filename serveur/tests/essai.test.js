import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, invite, creerCompte, creerBrouillon, bonnesReponses, viderBase, fermerConnexions, requete,
} from './aide/api.js';
import { effacerEssais } from '../src/fonctionnalites/parties/parties.depot.js';

let prof;
let autreProf;
let joueur;
let admin;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  ({ agent: joueur } = await creerCompte('JOUEUR'));
});
after(fermerConnexions);

// Joue tout le quiz en répondant juste ; renvoie l'identifiant de la partie
async function jouerEssai(agent, quiz) {
  const { body } = await agent.post(`${API}/parties/essai`).send({ quizId: quiz.id }).expect(201);
  assert.equal(body.essai, true);
  let question = body.question;
  while (question) {
    const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: bonnesReponses(quiz, question.id) }).expect(200);
    assert.equal(r.correcte, true);                       // la correction est visible, même pour un examen
    question = r.questionSuivante;
  }
  return body.partieId;
}

describe('Mode essai du professeur', () => {
  it('joue son brouillon, voit la correction et le résultat, sans lien de partage', async () => {
    const quiz = await creerBrouillon(prof);
    const id = await jouerEssai(prof, quiz);
    const { body } = await prof.get(`${API}/parties/${id}/resultat`).expect(200);
    assert.equal(body.essai, true);
    assert.equal(body.bonnesReponses, 5);
    assert.equal(body.jetonPartage, null);
  });

  it('un examen s’essaie comme un quiz : pas de surveillance, correction visible', async () => {
    const quiz = await creerBrouillon(prof, { mode: 'EXAMEN' });
    const id = await jouerEssai(prof, quiz);
    const { body } = await prof.get(`${API}/parties/${id}/resultat`).expect(200);
    assert.ok(body.questions.length > 0);
  });

  it('un essai ne compte ni dans les statistiques ni dans les rapports', async () => {
    const quiz = await creerBrouillon(prof);
    await jouerEssai(prof, quiz);
    const { body: stats } = await prof.get(`${API}/createur/quiz/${quiz.id}/statistiques`).expect(200);
    assert.equal(stats.parties, 0);
    assert.ok(stats.questions.every((q) => q.reponses === 0));
    const { body: rapport } = await prof.get(`${API}/createur/quiz/${quiz.id}/parties`).expect(200);
    assert.equal(rapport.parties.length, 0);
  });

  it('seulement son propre quiz, et seulement un professeur', async () => {
    const quiz = await creerBrouillon(prof);
    await autreProf.post(`${API}/parties/essai`).send({ quizId: quiz.id }).expect(404);
    await joueur.post(`${API}/parties/essai`).send({ quizId: quiz.id }).expect(403);
    await invite().post(`${API}/parties/essai`).send({ quizId: quiz.id }).expect(401);
    const vide = await creerBrouillon(prof, { questions: [] });
    await prof.post(`${API}/parties/essai`).send({ quizId: vide.id }).expect(404);
    assert.ok(admin);
  });

  it('les essais de plus de 3 heures s’effacent', async () => {
    const quiz = await creerBrouillon(prof);
    const id = await jouerEssai(prof, quiz);
    await requete(`UPDATE partie SET commencee_le = now() - interval '4 hours' WHERE id = $1`, [id]);
    assert.ok(await effacerEssais() >= 1);
    const { rows } = await requete('SELECT 1 FROM partie WHERE id = $1', [id]);
    assert.equal(rows.length, 0);
  });
});
