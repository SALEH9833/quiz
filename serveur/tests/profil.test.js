import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, MOT_DE_PASSE, invite, creerCompte, creerQuizPublie, bonnesReponses, viderBase, fermerConnexions,
} from './aide/api.js';

before(viderBase);
after(fermerConnexions);

const modifier = (agent, corps) => agent.patch(`${API}/comptes/moi`).send(corps);

describe('Modifier son profil (BF-P11)', () => {
  it('401 pour un invité', async () => {
    await modifier(invite(), { pseudo: 'nouveau' }).expect(401);
  });

  it('pseudo, photo envoyée depuis l’appareil, qui peut m’écrire : sans mot de passe', async () => {
    const { agent } = await creerCompte();
    const res = await modifier(agent, { pseudo: 'nouveau_pseudo', messagesDe: 'CLASSE' }).expect(200);
    assert.equal(res.body.pseudo, 'nouveau_pseudo');
    assert.equal(res.body.messagesDe, 'CLASSE');
    assert.equal(res.body.motDePasseHache, undefined);

    const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a3e2bf2e0000000049454e44ae426082', 'hex');
    const { body: photo } = await agent.post(`${API}/comptes/moi/photo`).set('Content-Type', 'image/png').send(png).expect(201);
    assert.match(photo.avatar, /^\/api\/v1\/images\//);
    await agent.get(photo.avatar.replace('/api/v1', API)).expect(200);
    const { body: autre } = await agent.post(`${API}/comptes/moi/photo`).set('Content-Type', 'image/png').send(png).expect(201);
    await agent.get(photo.avatar.replace('/api/v1', API)).expect(404);        // l'ancienne photo est effacée
    await agent.post(`${API}/comptes/moi/photo`).set('Content-Type', 'image/png').send(Buffer.from('pas une image')).expect(400);
    assert.notEqual(autre.avatar, photo.avatar);
    await modifier(agent, { avatar: 'https://exemple.com/a.png' }).expect(400);

    const retire = await modifier(agent, { avatar: null }).expect(200);
    assert.equal(retire.body.avatar, null);
    assert.equal(retire.body.pseudo, 'nouveau_pseudo');           // le reste ne bouge pas
  });

  const invalides = [
    ['corps vide', {}],
    ['champ inconnu seulement', { role: 'ADMIN' }],
    ['pseudo invalide', { pseudo: 'a b' }],
    ['avatar en http://', { avatar: 'http://exemple.com/a.png' }],
    ['qui peut m’écrire inconnu', { messagesDe: 'PERSONNE' }],
    ['avatar javascript:', { avatar: 'javascript:alert(1)' }],
    ['e-mail invalide', { email: 'pas-un-email', motDePasseActuel: MOT_DE_PASSE }],
    ['nouveau mot de passe trop court', { nouveauMotDePasse: 'court', motDePasseActuel: MOT_DE_PASSE }],
    ["changer l'e-mail sans mot de passe actuel", { email: 'x@exemple.com' }],
  ];
  for (const [nom, corps] of invalides) {
    it(`400 : ${nom}`, async () => {
      const { agent } = await creerCompte();
      await modifier(agent, corps).expect(400);
    });
  }

  it('on ne peut pas se donner un rôle', async () => {
    const { agent } = await creerCompte();
    const res = await modifier(agent, { pseudo: 'pas_admin', role: 'ADMIN', actif: false }).expect(200);
    assert.equal(res.body.role, 'JOUEUR');
    assert.equal(res.body.actif, true);
  });

  it('403 si le mot de passe actuel est faux', async () => {
    const { agent } = await creerCompte();
    await modifier(agent, { email: 'vole@exemple.com', motDePasseActuel: 'mauvais-mot-de-passe' }).expect(403);
  });

  it("changer l'e-mail et le mot de passe, puis se reconnecter avec", async () => {
    const { agent } = await creerCompte();
    const res = await modifier(agent, {
      email: 'Nouvelle@Exemple.com', nouveauMotDePasse: 'nouveau-mot-de-passe', motDePasseActuel: MOT_DE_PASSE,
    }).expect(200);
    assert.equal(res.body.email, 'nouvelle@exemple.com');

    const connexion = (motDePasse) =>
      invite().post(`${API}/comptes/connexion`).send({ email: 'nouvelle@exemple.com', motDePasse });
    await connexion(MOT_DE_PASSE).expect(401);
    await connexion('nouveau-mot-de-passe').expect(200);
  });

  it('409 si le pseudo est déjà pris (RG-16)', async () => {
    const { utilisateur: autre } = await creerCompte();
    const { agent } = await creerCompte();
    await modifier(agent, { pseudo: autre.pseudo }).expect(409);
  });
});

describe('Historique de ses parties (BF-P10)', () => {
  it('401 pour un invité', async () => {
    await invite().get(`${API}/comptes/moi/parties`).expect(401);
  });

  it('seulement MES parties terminées, les plus récentes d’abord', async () => {
    const { agent: admin } = await creerCompte('ADMIN');
    const { agent: createur } = await creerCompte('CREATEUR');
    const quiz = await creerQuizPublie(createur, admin);
    const { agent: joueur } = await creerCompte();
    const { agent: autre } = await creerCompte();

    async function jouer(agent, bien) {
      const { body } = await agent.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);
      let question = body.question;
      while (question) {
        const choix = bien ? bonnesReponses(quiz, question.id) : [];
        const { body: r } = await agent.post(`${API}/parties/${body.partieId}/reponses`)
          .send({ questionId: question.id, reponseIds: choix }).expect(200);
        question = r.questionSuivante;
      }
    }
    await jouer(joueur, false);
    await jouer(joueur, true);
    await jouer(autre, true);
    await joueur.post(`${API}/parties`).send({ quizId: quiz.id }).expect(201);   // pas finie

    const { body } = await joueur.get(`${API}/comptes/moi/parties`).expect(200);
    assert.equal(body.length, 2);
    assert.equal(body[0].bonnesReponses, 5);            // la plus récente
    assert.equal(body[1].bonnesReponses, 0);
    assert.equal(body[0].nombreQuestions, 5);
    assert.equal(body[0].quiz, 'Les bases de JavaScript');
    assert.ok(body[0].jetonPartage);
  });
});
