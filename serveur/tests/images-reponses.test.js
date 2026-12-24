// Une image pour chaque réponse d'un QCM ou d'un sondage : envoyée, gardée, rendue au joueur et au direct
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, QUESTIONS, invite, creerCompte, creerBrouillon, viderBase, fermerConnexions } from './aide/api.js';

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082', 'hex');

let prof;
let images;
before(async () => {
  await viderBase();
  ({ agent: prof } = await creerCompte('CREATEUR'));
  images = [];
  for (let i = 0; i < 3; i++) {
    const { body } = await prof.post(`${API}/createur/images`).set('Content-Type', 'image/png').send(PNG).expect(201);
    images.push(body.url);
  }
});
after(fermerConnexions);

const qcmImages = () => ({
  type: 'QCM_UNIQUE',
  enonce: 'Quel schéma montre une topologie en étoile ?',
  reponses: [
    { texte: '', image: images[0], estCorrecte: true },
    { texte: 'Schéma B', image: images[1], estCorrecte: false },
    { texte: 'Aucun des deux', estCorrecte: false },
  ],
});

describe('Images des réponses', () => {
  it('une réponse avec image peut se passer de texte ; l’image revient partout', async () => {
    const quiz = await creerBrouillon(prof, { questions: [qcmImages(), ...QUESTIONS.slice(0, 4)] });
    const q = quiz.questions.find((x) => x.enonce === qcmImages().enonce);
    assert.deepEqual(q.reponses.map((r) => r.image ?? null).sort(), [images[0], images[1], null].sort());
    assert.equal(q.reponses.find((r) => r.image === images[0]).texte, '');

    const { body: detail } = await prof.get(`${API}/createur/quiz/${quiz.id}`).expect(200);
    const relue = detail.questions.find((x) => x.id === q.id);
    assert.equal(relue.reponses.find((r) => r.texte === 'Schéma B').image, images[1]);

    // Publié (la vérification accepte une réponse faite d'une image seule), puis joué : le joueur reçoit les images
    await prof.post(`${API}/createur/quiz/${quiz.id}/publier`).expect(200);
    const joueur = invite();
    const { body: partie } = await joueur.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    let question = partie.question;
    while (question && question.id !== q.id) {
      const { body: r } = await joueur.post(`${API}/parties/${partie.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: [] }).expect(200);
      question = r.questionSuivante;
    }
    assert.ok(question, 'la question en images est bien jouée');
    assert.deepEqual(question.reponses.map((r) => r.image ?? null).sort(), [images[0], images[1], null].sort());
  });

  it('refuse une image étrangère, une réponse sans texte ni image, et ignore les images d’un vrai ou faux', async () => {
    const quiz = await creerBrouillon(prof);
    const ajouter = (question) => prof.post(`${API}/createur/quiz/${quiz.id}/questions`).send(question);
    const etrangere = qcmImages();
    etrangere.reponses[0].image = 'https://exemple.com/piege.png';
    await ajouter(etrangere).expect(400);
    const vide = qcmImages();
    vide.reponses[0].image = null;
    await ajouter(vide).expect(400);
    const { body: vf } = await ajouter({
      type: 'VRAI_FAUX', enonce: 'Un switch travaille en couche 2.',
      reponses: [{ texte: 'Vrai', image: images[2], estCorrecte: true }, { texte: 'Faux', estCorrecte: false }],
    }).expect(201);
    assert.equal(vf.reponses[0].image, null);
  });

  it('sondage avec des images', async () => {
    const quiz = await creerBrouillon(prof);
    const { body } = await prof.post(`${API}/createur/quiz/${quiz.id}/questions`).send({
      type: 'SONDAGE', enonce: 'Quel logo préférez-vous ?',
      reponses: [{ texte: '', image: images[0] }, { texte: '', image: images[1] }],
    }).expect(201);
    assert.deepEqual(body.reponses.map((r) => r.image), [images[0], images[1]]);
  });
});
