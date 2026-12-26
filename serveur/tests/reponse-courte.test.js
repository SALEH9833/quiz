// Question « Réponse courte » : l'élève tape un mot, comparé aux réponses acceptées
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, invite, creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions, QUESTIONS,
} from './aide/api.js';
import { normaliser } from '../src/reponseCourte.js';

const COURTE = (enonce, ...acceptees) => ({
  type: 'REPONSE_COURTE', enonce, reponses: acceptees.map((texte) => ({ texte })),
});
const COURTES = [
  COURTE('Dans Strategy, quelle classe garde une référence vers la stratégie ?', 'Context', 'Contexte'),
  COURTE('Quel mot-clé Java permet à une classe de réaliser une interface ?', 'implements'),
  COURTE('Quel port utilise HTTPS par défaut ?', '443'),
  COURTE('Quel attribut HTML donne l’adresse d’un lien ?', 'href'),
  COURTE('Quel outil sert à scanner les ports ?', 'nmap'),
];

let createur;
let admin;
let quiz;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: createur } = await creerCompte('CREATEUR'));
  quiz = await creerQuizPublie(createur, admin, { questions: COURTES, titre: 'Réponses courtes' });
});
after(fermerConnexions);

describe('Réponse courte : créer la question', () => {
  it('toutes les réponses sont acceptées (correctes), de 1 à 6', async () => {
    const q = quiz.questions[0];
    assert.equal(q.type, 'REPONSE_COURTE');
    assert.deepEqual(q.reponses.map((r) => [r.texte, r.estCorrecte]), [['Context', true], ['Contexte', true]]);
  });

  it('400 : aucune réponse, plus de 6, ou deux réponses identiques une fois normalisées', async () => {
    const brouillon = await creerBrouillon(createur, { questions: [QUESTIONS[0]] });
    const ajouter = (q) => createur.post(`${API}/createur/quiz/${brouillon.id}/questions`).send(q);
    await ajouter(COURTE('Vide ?')).expect(400);
    await ajouter(COURTE('Trop ?', 'a', 'b', 'c', 'd', 'e', 'f', 'g')).expect(400);
    await ajouter(COURTE('Doublon ?', 'Context', ' context. ')).expect(400);
    await ajouter(COURTE('Accents ?', 'Élève', 'eleve')).expect(400);
    await ajouter(COURTE('Une seule ?', 'Context')).expect(201);
  });

  it('normalise : majuscules, accents, espaces et ponctuation autour ne comptent pas', () => {
    assert.equal(normaliser('  Le   CONTEXTE.  '), 'le contexte');
    assert.equal(normaliser('« Élève »'), 'eleve');
    assert.equal(normaliser('a.b'), 'a.b');                 // la ponctuation au milieu reste
  });

  it('arabe : voyelles courtes, hamza, ta marbuta, alif maqsura et ponctuation arabe ne comptent pas', () => {
    assert.equal(normaliser('كِتَابٌ'), normaliser('كتاب'));
    assert.equal(normaliser('أحمد'), normaliser('احمد'));
    assert.equal(normaliser('إسلام'), normaliser('اسلام'));
    assert.equal(normaliser('مدرسة'), normaliser('مدرسه'));
    assert.equal(normaliser('على'), normaliser('علي'));
    assert.equal(normaliser('الرّباط؟ '), normaliser('الرباط'));
    assert.equal(normaliser('٤٤٣'), '443');
    assert.notEqual(normaliser('كتاب'), normaliser('كاتب'));            // un autre mot reste différent
  });
});

describe('Réponse courte : jouer', () => {
  async function jouer(textes) {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    let question = body.question;
    const resultats = [];
    while (question) {
      assert.deepEqual(question.reponses, []);           // les réponses acceptées ne partent jamais
      const texte = textes[question.enonce];
      const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
        .send({ questionId: question.id, texte }).expect(200);
      resultats.push({ enonce: question.enonce, ...r });
      question = r.questionSuivante;
    }
    return { agent, partieId: body.partieId, resultats };
  }

  it('juste si le mot correspond à une réponse acceptée, quelle que soit l’écriture', async () => {
    const textes = {
      [COURTES[0].enonce]: '  le contexte ',                 // « le » en trop : faux
      [COURTES[1].enonce]: 'IMPLEMENTS',
      [COURTES[2].enonce]: '443.',
      [COURTES[3].enonce]: '« href »',
      [COURTES[4].enonce]: 'Nmap',
    };
    const { agent, partieId, resultats } = await jouer(textes);
    const par = Object.fromEntries(resultats.map((r) => [r.enonce, r]));
    assert.equal(par[COURTES[0].enonce].correcte, false);
    assert.deepEqual([...par[COURTES[0].enonce].reponsesAcceptees].sort(), ['Context', 'Contexte']);
    for (const q of COURTES.slice(1)) {
      assert.equal(par[q.enonce].correcte, true, q.enonce);
      assert.ok(par[q.enonce].points > 100);
    }
    // La correction finale garde le mot tapé
    const { body: detail } = await agent.get(`${API}/parties/${partieId}/resultat`).expect(200);
    const q0 = detail.questions.find((q) => q.enonce === COURTES[0].enonce);
    assert.equal(q0.texteSaisi, 'le contexte');
  });

  it('400 : des identifiants de réponses au lieu du texte, ou un texte trop long', async () => {
    const agent = invite();
    const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
    const autre = quiz.questions.find((q) => q.id !== body.question.id);
    await agent.post(`${API}/parties/${body.partieId}/reponses`)
      .send({ questionId: body.question.id, reponseIds: [autre.reponses[0].id] }).expect(400);
    await agent.post(`${API}/parties/${body.partieId}/reponses`)
      .send({ questionId: body.question.id, texte: 'x'.repeat(101) }).expect(400);
    // Rien tapé : la question compte comme fausse
    const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
      .send({ questionId: body.question.id, texte: '' }).expect(200);
    assert.equal(r.correcte, false);
  });
});

describe('Réponse courte : session en direct', () => {
  it('rien n’est révélé pendant la question ; ensuite la réponse acceptée et le nombre d’élèves qui l’ont trouvée', async () => {
    const { body: s } = await createur.post(`${API}/createur/sessions`).send({ quizId: quiz.id, ordreAleatoire: false }).expect(201);
    const eleves = [invite(), invite()];
    for (const [i, e] of eleves.entries()) {
      await e.post(`${API}/sessions/${s.code}/participants`).send({ participant: `Élève ${i + 1}` })
        .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36').expect(201);
    }
    await createur.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);
    const parties = [];
    for (const e of eleves) parties.push((await e.post(`${API}/sessions/participant/commencer`).expect(201)).body.partieId);

    const { body: hote } = await createur.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.deepEqual(hote.direct.question.reponses, []);          // l'écran projeté ne montre rien
    const qid = hote.direct.question.id;
    const vue = (await eleves[0].get(`${API}/sessions/participant/direct`).expect(200)).body.direct;
    assert.deepEqual(vue.question.reponses, []);

    await eleves[0].post(`${API}/parties/${parties[0]}/reponses`).send({ questionId: qid, texte: 'context' }).expect(200);
    const attente = (await eleves[0].get(`${API}/sessions/participant/direct`).expect(200)).body.direct;
    assert.equal(attente.moi.aRepondu, true);
    assert.equal(attente.repondus, 1);
    await eleves[1].post(`${API}/parties/${parties[1]}/reponses`).send({ questionId: qid, texte: 'contexto' }).expect(200);

    const apres = (await eleves[1].get(`${API}/sessions/participant/direct`).expect(200)).body.direct;
    assert.equal(apres.phase, 'CORRECTION');
    assert.equal(apres.moi.correcte, false);
    assert.equal(apres.moi.texte, 'contexto');
    // Trié par texte : l'ordre des réponses acceptées ne compte pas (uuid de même milliseconde en local)
    assert.deepEqual(apres.question.reponses.map((r) => [r.texte, r.choisiePar]).sort(), [['Context', 1], ['Contexte', 0]]);
  });
});
