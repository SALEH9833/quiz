import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, invite, creerCompte, creerBrouillon, creerQuizPublie, bonnesReponses, viderBase, fermerConnexions,
  requete, reculerChrono,
} from './aide/api.js';
import { typeAppareil } from '../src/fonctionnalites/parties/parties.service.js';

const UA = {
  ORDINATEUR: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36',
  TELEPHONE: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36',
  TABLETTE: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36',
  IPAD: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
};

let admin;
let prof;
let autreProf;
let brouillon;
let publie;

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  brouillon = await creerBrouillon(prof, { titre: 'Diagrammes UML' });
  publie = await creerQuizPublie(prof, admin);
});
after(fermerConnexions);

// Ces tests font entrer des élèves après le lancement : les retardataires sont acceptés
const lancer = (corps) => prof.post(`${API}/createur/sessions`).send({ retardataires: true, ...corps });
const rejoindre = (agent, code, participant, ua = UA.ORDINATEUR, appareil) =>
  agent.post(`${API}/sessions/${code}/participants`).set('User-Agent', ua).send({ participant, appareil });
const commencer = (agent) => agent.post(`${API}/sessions/participant/commencer`);
const lancerTest = (s) => prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(204);

// Rejoint, attend le lancement, commence : renvoie le départ de la partie
async function entrer(s, nom, agent = invite()) {
  await rejoindre(agent, s.code, nom).expect(201);
  const { body } = await commencer(agent).expect(201);
  return { agent, depart: body };
}

describe('Type d’appareil', () => {
  it('reconnaît ordinateur, téléphone, tablette Android et iPad (qui se présente comme un Mac)', () => {
    assert.equal(typeAppareil(UA.ORDINATEUR), 'ORDINATEUR');
    assert.equal(typeAppareil(UA.TELEPHONE), 'TELEPHONE');
    assert.equal(typeAppareil(UA.TABLETTE), 'TABLETTE');
    assert.equal(typeAppareil(UA.IPAD), 'ORDINATEUR');
    assert.equal(typeAppareil(UA.IPAD, 'TABLETTE'), 'TABLETTE');
    assert.equal(typeAppareil(UA.ORDINATEUR, 'TABLETTE'), 'ORDINATEUR');      // un PC ne peut pas se dire tablette
    assert.equal(typeAppareil(UA.TELEPHONE, 'ORDINATEUR'), 'TELEPHONE');      // ni un téléphone, ordinateur
  });
});

describe('Lancer une session (professeur)', () => {
  it('un code à 6 chiffres, même pour un brouillon ; le quiz d’un autre : 404', async () => {
    const { body } = await lancer({ quizId: brouillon.id }).expect(201);
    assert.match(body.code, /^[0-9]{6}$/);
    await autreProf.post(`${API}/createur/sessions`).send({ quizId: brouillon.id }).expect(404);
    await autreProf.get(`${API}/createur/sessions/${body.id}`).expect(404);
    await invite().post(`${API}/createur/sessions`).send({ quizId: brouillon.id }).expect(401);
  });

  it('400 : appareils vides ou inconnus, surveillance qui n’est pas un booléen', async () => {
    await lancer({ quizId: brouillon.id, appareils: [] }).expect(400);
    await lancer({ quizId: brouillon.id, appareils: [] }).expect(400);                            // au moins un
    await lancer({ quizId: brouillon.id, appareils: ['ORDINATEUR', 'MONTRE'] }).expect(400);
    const { body: deux } = await lancer({ quizId: brouillon.id, appareils: ['ORDINATEUR', 'TABLETTE', 'TABLETTE'] }).expect(201);
    const { body: detail } = await prof.get(`${API}/createur/sessions/${deux.id}`).expect(200);
    assert.deepEqual([...detail.session.appareils].sort(), ['ORDINATEUR', 'TABLETTE']);           // deux types : possible
    await rejoindre(invite(), deux.code, 'Sur PC').expect(201);
    const refus = await rejoindre(invite(), deux.code, 'Sur tel', UA.TELEPHONE).expect(403);
    assert.equal(refus.body.code, 'APPAREIL_INTERDIT');
    assert.match(refus.body.erreur, /ordinateur ou tablette/);
    await lancer({ quizId: brouillon.id, appareils: ['CONSOLE'] }).expect(400);
    await lancer({ quizId: brouillon.id, surveillee: 'oui' }).expect(400);
  });
});

describe('Ordre des questions', () => {
  // Joue toute la partie et renvoie les questions dans l'ordre reçu, avec l'ordre des réponses
  async function parcours(agent, depart) {
    const vues = [];
    let question = depart.question;
    while (question) {
      vues.push({ id: question.id, reponses: question.reponses.map((r) => r.texte) });
      ({ body: { questionSuivante: question } } = await agent.post(`${API}/parties/${depart.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: bonnesReponses(publie, question.id) }).expect(200));
    }
    return vues;
  }

  it('piloté sans chrono : la question attend que toute la classe ait répondu', async () => {
    const { body: s } = await lancer({ quizId: publie.id, ordreAleatoire: false, pilote: true, chrono: null }).expect(201);
    const [amina, yanis] = [invite(), invite()];
    await rejoindre(amina, s.code, 'Amina C.').expect(201);
    await rejoindre(yanis, s.code, 'Yanis C.').expect(201);
    await lancerTest(s);
    const { body: da } = await commencer(amina).expect(201);
    const { body: dy } = await commencer(yanis).expect(201);
    const lire = () => prof.get(`${API}/createur/sessions/${s.id}`).expect(200).then((r) => r.body.direct);
    const q = (await lire()).question;
    // Une heure plus tard : sans pilote, le chrono serait fini depuis longtemps ; ici la question reste
    await requete(`UPDATE session SET direct_debut = now() - interval '1 hour' WHERE id = $1`, [s.id]);
    assert.equal((await lire()).phase, 'QUESTION');
    await amina.post(`${API}/parties/${da.partieId}/reponses`).send({ questionId: q.id, reponseIds: bonnesReponses(publie, q.id) }).expect(200);
    assert.equal((await lire()).phase, 'QUESTION');                       // Yanis n'a pas encore répondu
    await yanis.post(`${API}/parties/${dy.partieId}/reponses`).send({ questionId: q.id, reponseIds: bonnesReponses(publie, q.id) }).expect(200);
    const d = await lire();
    assert.equal(d.phase, 'CORRECTION');                                   // tout le monde a répondu
    const { body: hote } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    const p = hote.participants.find((x) => x.nom === 'Amina C.');
    assert.equal(p.score, 100);                                            // juste, mais pas de bonus après une heure
    assert.deepEqual([p.bonnesReponses, p.faussesReponses], [1, 0]);
  });

  it('piloté : chrono de 10 s par défaut, modifiable pendant le test, et +10 s', async () => {
    await lancer({ quizId: publie.id, ordreAleatoire: false, pilote: true, chrono: 3 }).expect(400);
    await lancer({ quizId: publie.id, ordreAleatoire: false, pilote: true, chrono: '10' }).expect(400);
    const { body: s } = await lancer({ quizId: publie.id, ordreAleatoire: false, pilote: true }).expect(201);
    const [amina, yanis] = [invite(), invite()];
    await rejoindre(amina, s.code, 'Amina T.').expect(201);
    await rejoindre(yanis, s.code, 'Yanis T.').expect(201);
    await lancerTest(s);
    await commencer(amina).expect(201);
    await commencer(yanis).expect(201);
    const lire = () => prof.get(`${API}/createur/sessions/${s.id}`).expect(200).then((r) => r.body);
    let hote = await lire();
    assert.equal(hote.session.chrono, 10);
    assert.deepEqual([hote.direct.chrono, hote.direct.temps], [10, 10]);   // 10 s, quelle que soit la durée de la question
    assert.ok(hote.direct.tempsRestant > 8 && hote.direct.tempsRestant <= 10);
    // +10 s pour tout le monde
    await prof.post(`${API}/createur/sessions/${s.id}/temps`).send({ secondes: 10 }).expect(200);
    assert.ok((await lire()).direct.tempsRestant > 18);
    // Le professeur passe à 30 s pendant le test : compte dès la question suivante
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ chrono: 30 }).expect(200);
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ chrono: 400 }).expect(400);
    // Le chrono est fini : la correction s'affiche, et reste (piloté) jusqu'à ce que le professeur avance
    await requete(`UPDATE session SET direct_fin = now() - interval '1 second' WHERE id = $1`, [s.id]);
    assert.equal((await lire()).direct.phase, 'CORRECTION');
    await requete(`UPDATE session SET direct_debut = now() - interval '1 minute' WHERE id = $1`, [s.id]);
    assert.equal((await lire()).direct.phase, 'CORRECTION');
    await prof.post(`${API}/createur/sessions/${s.id}/suivante`).send({ sauterClassement: true }).expect(204);
    hote = await lire();
    assert.deepEqual([hote.direct.rang, hote.direct.temps], [2, 30]);
    assert.ok(hote.direct.tempsRestant > 28);
    // Sans chrono, à partir de la question suivante
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ chrono: null }).expect(200);
    assert.equal((await lire()).session.chrono, null);
  });

  it('piloté : depuis la correction, le professeur peut passer directement à la question suivante', async () => {
    const { body: s } = await lancer({ quizId: publie.id, ordreAleatoire: false, pilote: true }).expect(201);
    const amina = invite();
    await rejoindre(amina, s.code, 'Amina S.').expect(201);
    await lancerTest(s);
    const { body: d } = await commencer(amina).expect(201);
    const lire = () => prof.get(`${API}/createur/sessions/${s.id}`).expect(200).then((r) => r.body.direct);
    const q = (await lire()).question;
    await amina.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: q.id, reponseIds: bonnesReponses(publie, q.id) }).expect(200);
    const c = await lire();
    assert.equal(c.phase, 'CORRECTION');
    assert.equal(c.repondus, c.actifs);                                   // l'écran affiche « Tout le monde a répondu »
    await prof.post(`${API}/createur/sessions/${s.id}/suivante`).send({ sauterClassement: true }).expect(204);
    assert.deepEqual(await lire().then((x) => [x.phase, x.rang]), ['QUESTION', 2]);
  });

  it('piloté par le professeur : la correction et le classement attendent qu’il avance', async () => {
    const { body: s } = await lancer({ quizId: publie.id, ordreAleatoire: false, pilote: true }).expect(201);
    await lancer({ quizId: publie.id, ordreAleatoire: false, pilote: 'oui' }).expect(400);
    const amina = invite();
    await rejoindre(amina, s.code, 'Amina P.').expect(201);
    await lancerTest(s);
    const { body: d } = await commencer(amina).expect(201);
    const lire = () => prof.get(`${API}/createur/sessions/${s.id}`).expect(200).then((r) => r.body);
    let hote = await lire();
    assert.equal(hote.session.pilote, true);
    assert.equal(hote.direct.pilote, true);
    const q = hote.direct.question;
    await amina.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: q.id, reponseIds: bonnesReponses(publie, q.id) }).expect(200);
    // On vieillit la correction : sans pilote, elle serait passée au classement depuis longtemps
    await requete(`UPDATE session SET direct_debut = now() - interval '1 minute' WHERE id = $1`, [s.id]);
    hote = await lire();
    assert.equal(hote.direct.phase, 'CORRECTION');
    assert.equal(hote.direct.prochaineEtape, null);
    // La carte du participant garde sa dernière réponse (juste) avec son heure
    assert.equal(hote.participants[0].derniereReponse.correcte, true);
    assert.ok(hote.participants[0].derniereReponse.le);
    await prof.post(`${API}/createur/sessions/${s.id}/suivante`).expect(204);
    hote = await lire();
    assert.equal(hote.direct.phase, 'CLASSEMENT');
    await requete(`UPDATE session SET direct_debut = now() - interval '1 minute' WHERE id = $1`, [s.id]);
    assert.equal((await lire()).direct.phase, 'CLASSEMENT');
    await prof.post(`${API}/createur/sessions/${s.id}/suivante`).expect(204);
    hote = await lire();
    assert.deepEqual([hote.direct.phase, hote.direct.rang], ['QUESTION', 2]);
  });

  it('« même ordre pour tous » : en direct, toute la salle sur la même question, correction puis classement', async () => {
    const { body: s } = await lancer({ quizId: publie.id, ordreAleatoire: false }).expect(201);
    const { body: quiz } = await prof.get(`${API}/createur/quiz/${publie.id}`).expect(200);   // l'ordre de l'éditeur
    const amina = invite();
    const yanis = invite();
    await rejoindre(amina, s.code, 'Amina B.').expect(201);
    await rejoindre(yanis, s.code, 'Yanis K.').expect(201);
    const { body: infos } = await invite().get(`${API}/sessions/${s.code}`).expect(200);
    assert.equal(infos.direct, true);
    await lancerTest(s);
    const { body: da } = await commencer(amina).expect(201);
    const { body: dy } = await commencer(yanis).expect(201);
    assert.equal(da.direct, true);
    const direct = (agent) => agent.get(`${API}/sessions/participant/direct`).expect(200).then((r) => r.body.direct);
    const repondre = (agent, partieId, questionId, reponseIds) =>
      agent.post(`${API}/parties/${partieId}/reponses`).send({ questionId, reponseIds });

    // Question 1 : la même pour tous, dans l'ordre de l'éditeur, sans les bonnes réponses
    let vue = await direct(amina);
    assert.equal(vue.phase, 'QUESTION');
    assert.equal(vue.rang, 1);
    assert.equal(vue.question.id, quiz.questions[0].id);
    assert.deepEqual(vue.question.reponses.map((r) => r.texte), quiz.questions[0].reponses.map((r) => r.texte));
    assert.doesNotMatch(JSON.stringify(vue), /estCorrecte/);
    assert.equal((await direct(yanis)).question.id, vue.question.id);
    const { body: hote } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(hote.direct.phase, 'QUESTION');
    assert.equal(hote.direct.actifs, 2);

    const q1 = quiz.questions[0];
    const bonne = q1.reponses.filter((r) => r.estCorrecte).map((r) => r.id);
    const fausse = [q1.reponses.find((r) => !r.estCorrecte).id];
    assert.deepEqual((await repondre(amina, da.partieId, q1.id, bonne).expect(200)).body, { enregistree: true });
    await repondre(amina, da.partieId, q1.id, bonne).expect(409);                       // une seule réponse
    vue = await direct(amina);
    assert.equal(vue.phase, 'QUESTION');                                                // Yanis n'a pas répondu
    assert.equal(vue.moi.aRepondu, true);
    await repondre(yanis, dy.partieId, q1.id, fausse).expect(200);

    // Tout le monde a répondu : la correction, pour toute la salle en même temps
    vue = await direct(amina);
    assert.equal(vue.phase, 'CORRECTION');
    assert.equal(vue.moi.correcte, true);
    assert.ok(vue.moi.points > 100);
    assert.equal(vue.question.reponses.find((r) => r.id === bonne[0]).choisiePar, 1);
    assert.equal((await direct(yanis)).moi.correcte, false);
    const res = await repondre(yanis, dy.partieId, q1.id, bonne).expect(409);
    assert.equal(res.body.code, 'QUESTION_FINIE');

    // Le professeur passe à la question suivante sans attendre
    await prof.post(`${API}/createur/sessions/${s.id}/suivante`).expect(204);
    vue = await direct(yanis);
    assert.equal(vue.rang, 2);
    assert.equal(vue.phase, 'QUESTION');

    // +10 s pour la question en cours ; pause : rien n'avance
    const avant = vue.tempsRestant;
    await prof.post(`${API}/createur/sessions/${s.id}/temps`).send({ secondes: 10 }).expect(200);
    assert.ok((await direct(yanis)).tempsRestant >= avant + 9);
    await prof.post(`${API}/createur/sessions/${s.id}/pause`).expect(204);
    await prof.post(`${API}/createur/sessions/${s.id}/suivante`).expect(409);
    await prof.post(`${API}/createur/sessions/${s.id}/reprendre`).expect(204);

    // Le chrono s'écoule sans réponse : 0 point, correction, classement, puis question 3
    await requete(`UPDATE session SET direct_fin = now() - interval '1 second' WHERE id = $1`, [s.id]);
    vue = await direct(amina);
    assert.equal(vue.phase, 'CORRECTION');
    assert.equal(vue.moi.points, 0);
    await requete(`UPDATE session SET direct_debut = direct_debut - interval '6 seconds' WHERE id = $1`, [s.id]);
    vue = await direct(amina);
    assert.equal(vue.phase, 'CLASSEMENT');
    assert.deepEqual(vue.classement.map((c) => c.nom), ['Amina B.', 'Yanis K.']);
    assert.equal(vue.monRang, 1);
    await requete(`UPDATE session SET direct_debut = direct_debut - interval '6 seconds' WHERE id = $1`, [s.id]);
    assert.equal((await direct(amina)).rang, 3);

    // Une élève qui arrive maintenant rattrape d'abord les questions 1 et 2, chacune avec son chrono,
    // puis rejoint la question de la classe
    const lina = invite();
    await rejoindre(lina, s.code, 'Lina M.').expect(201);
    const { body: dl } = await commencer(lina).expect(201);
    const etatLina = () => lina.get(`${API}/sessions/participant/direct`).expect(200).then((r) => r.body);
    let rl = await etatLina();
    assert.deepEqual([rl.rattrapage.rang, rl.rattrapage.reste], [1, 2]);
    assert.equal(rl.rattrapage.question.id, q1.id);
    assert.doesNotMatch(JSON.stringify(rl.rattrapage), /estCorrecte/);
    assert.ok(rl.rattrapage.tempsRestant > 0);
    let { body: hoteRetard } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(hoteRetard.participants.find((p) => p.nom === 'Lina M.').aRattraper, 2);
    const juste = await repondre(lina, dl.partieId, q1.id, bonne).expect(200);
    assert.deepEqual([juste.body.rattrapage, juste.body.correcte], [true, true]);
    assert.ok(juste.body.points > 100);
    await repondre(lina, dl.partieId, q1.id, bonne).expect(409);                         // déjà faite
    rl = await etatLina();
    assert.equal(rl.rattrapage.rang, 2);
    // Son chrono de la question 2 s'écoule sans réponse : 0 point, et elle rejoint la classe (question 3)
    await reculerChrono(dl.partieId, 999);
    rl = await etatLina();
    assert.equal(rl.rattrapage, null);
    assert.equal(rl.direct.rang, 3);
    const { rows: [n] } = await requete('SELECT count(*)::int AS n, sum(points)::int AS points FROM reponse_jouee WHERE partie_id = $1', [dl.partieId]);
    assert.equal(n.n, 2);
    assert.ok(n.points > 100);

    // Jusqu'au bout : chaque question passe en correction, puis la suivante ; après la dernière, le podium
    for (let rang = 3; rang <= 5; rang++) {
      await prof.post(`${API}/createur/sessions/${s.id}/suivante`).expect(204);          // la réponse
      await prof.post(`${API}/createur/sessions/${s.id}/suivante`).expect(204);          // la suivante (ou la fin)
    }
    const { body: fin } = await amina.get(`${API}/sessions/participant/direct`).expect(200);
    assert.equal(fin.statut, 'FERMEE');
    const { body: suivi } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(suivi.session.etape, 'TERMINEE');
    assert.ok(suivi.participants.every((p) => p.statut === 'TERMINE'));
  });

  it('en direct, sans question ouverte (déjà répondu, en attendant la suite), quitter l’écran n’est pas un écart', async () => {
    const { body: s } = await lancer({ quizId: publie.id, ordreAleatoire: false, pilote: true, surveillee: true }).expect(201);
    const amina = invite();
    await rejoindre(amina, s.code, 'Amina E.').expect(201);
    await lancerTest(s);
    const { body: d } = await commencer(amina).expect(201);
    const q = (await prof.get(`${API}/createur/sessions/${s.id}`).expect(200)).body.direct.question;
    await amina.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: q.id, reponseIds: bonnesReponses(publie, q.id) }).expect(200);
    // Elle a répondu et attend la suite : son téléphone s'éteint (page cachée), puis la page se recharge
    const { body: r } = await amina.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'PAGE_QUITTEE' }).expect(200);
    assert.deepEqual([r.exclue, r.ignore], [false, true]);
    await amina.post(`${API}/sessions/participant/commencer`).expect(200);
    const { body: hote } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.deepEqual(hote.participants[0].incidents, []);
    // Question suivante ouverte : quitter l'écran compte de nouveau (session surveillée : exclusion)
    await prof.post(`${API}/createur/sessions/${s.id}/suivante`).send({ sauterClassement: true }).expect(204);
    const { body: r2 } = await amina.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'PAGE_QUITTEE' }).expect(200);
    assert.equal(r2.exclue, true);
  });

  it('par défaut, mélangé : chaque élève reçoit toutes les questions une fois ; 400 si ce n’est pas un booléen', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const { body: liste } = await prof.get(`${API}/createur/sessions`).expect(200);
    assert.equal(liste.find((x) => x.id === s.id).ordreAleatoire, true);
    await lancerTest(s);
    const { agent, depart } = await entrer(s, 'Lina M.');
    const vues = await parcours(agent, depart);
    assert.deepEqual(vues.map((v) => v.id).sort(), publie.questions.map((q) => q.id).sort());
    await lancer({ quizId: publie.id, ordreAleatoire: 'non' }).expect(400);
  });
});

describe('Rejoindre sans compte', () => {
  it('avec le code et un nom ; le professeur voit les participants en direct', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const { body: infos } = await invite().get(`${API}/sessions/${s.code}`).expect(200);
    assert.equal(infos.nombreQuestions, 5);

    await lancerTest(s);
    const { agent, depart } = await entrer(s, 'Amina B.');
    let question = depart.question;
    while (question) {
      ({ body: { questionSuivante: question } } = await agent.post(`${API}/parties/${depart.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: bonnesReponses(publie, question.id) }).expect(200));
    }
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants.length, 1);
    assert.equal(live.participants[0].nom, 'Amina B.');
    assert.equal(live.participants[0].statut, 'TERMINE');
    assert.equal(live.participants[0].appareil, 'ORDINATEUR');
    assert.equal(live.participants[0].bonnesReponses, 5);

    // Une partie de session n'entre pas dans le classement public
    const { body: classement } = await invite().get(`${API}/quiz/${publie.id}/classement`).expect(200);
    assert.equal(classement.classement.length, 0);
  });

  it('404 code inconnu ; 400 nom invalide ; 409 nom déjà pris', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    await invite().get(`${API}/sessions/000000`).expect(404);
    await rejoindre(invite(), 'abc', 'Lina').expect(404);
    await rejoindre(invite(), s.code, '=CMD()').expect(400);
    await rejoindre(invite(), s.code, 'x').expect(400);
    await rejoindre(invite(), s.code, 'Yanis').expect(201);
    const res = await rejoindre(invite(), s.code, 'yanis').expect(409);
    assert.equal(res.body.code, 'NOM_PRIS');
  });

  it('seulement sur les appareils choisis par le professeur', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id, appareils: ['TELEPHONE'] }).expect(201);
    const refus = await rejoindre(invite(), s.code, 'Sur PC', UA.ORDINATEUR).expect(403);
    assert.equal(refus.body.code, 'APPAREIL_INTERDIT');
    await rejoindre(invite(), s.code, 'Sur tablette', UA.TABLETTE).expect(403);
    await rejoindre(invite(), s.code, 'Sur telephone', UA.TELEPHONE).expect(201);

    const { body: t } = await lancer({ quizId: brouillon.id, appareils: ['TABLETTE'] }).expect(201);
    await rejoindre(invite(), t.code, 'Sur iPad', UA.IPAD, 'TABLETTE').expect(201);
  });

  it('la partie reste liée au navigateur : un autre navigateur ne peut pas répondre à sa place', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    await lancerTest(s);
    const { depart: d } = await entrer(s, 'Sara');
    await invite().post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: [] }).expect(404);
  });
});

describe('Salle d’attente (comme Wayground)', () => {
  it('on attend le lancement du professeur ; on voit les noms des autres ; le prof voit « ATTENTE »', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    const a = invite();
    const b = invite();
    await rejoindre(a, s.code, 'Alice').expect(201);
    await rejoindre(b, s.code, 'Bilal').expect(201);
    const { body: etat } = await a.get(`${API}/sessions/participant`).expect(200);
    assert.equal(etat.statut, 'ATTENTE');
    assert.deepEqual(etat.participants.map((p) => p.nom), ['Alice', 'Bilal']);
    assert.ok(etat.participants.every((p) => Number.isInteger(p.avatar) && p.score === undefined));   // pas de score en attente
    const res = await commencer(a).expect(409);
    assert.equal(res.body.code, 'ATTENTE');

    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.session.etape, 'ATTENTE');
    assert.deepEqual(live.participants.map((p) => p.statut), ['ATTENTE', 'ATTENTE']);

    await lancerTest(s);
    assert.equal((await a.get(`${API}/sessions/participant`).expect(200)).body.statut, 'LANCEE');
    await commencer(a).expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/lancer`).expect(409);         // déjà lancé
  });

  it('le professeur retire un participant avant qu’il commence ; pas après', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    const doublon = invite();
    const { body: j } = await rejoindre(doublon, s.code, 'Karim 2').expect(201);
    await prof.delete(`${API}/createur/sessions/${s.id}/participants/${j.participantId}`).expect(204);
    const res = await doublon.get(`${API}/sessions/participant`).expect(404);
    assert.equal(res.body.code, 'RETIRE');
    await commencer(doublon).expect(404);

    await lancerTest(s);
    const vrai = invite();
    const { body: k } = await rejoindre(vrai, s.code, 'Karim').expect(201);
    await commencer(vrai).expect(201);
    await prof.delete(`${API}/createur/sessions/${s.id}/participants/${k.participantId}`).expect(409);
    await autreProf.delete(`${API}/createur/sessions/${s.id}/participants/${k.participantId}`).expect(404);
  });

  it('recharger la page : on reprend (session libre) ; exclusion (session surveillée)', async () => {
    const { body: libre } = await lancer({ quizId: brouillon.id }).expect(201);
    await lancerTest(libre);
    const { agent, depart } = await entrer(libre, 'Reprise');
    const { body: reprise } = await commencer(agent).expect(200);
    assert.equal(reprise.reprise, true);
    assert.equal(reprise.question.id, depart.question.id);

    const { body: surveillee } = await lancer({ quizId: brouillon.id, surveillee: true }).expect(201);
    await lancerTest(surveillee);
    const { agent: tricheur } = await entrer(surveillee, 'Recharge');
    const res = await commencer(tricheur).expect(409);
    assert.equal(res.body.code, 'EXCLU');
  });
});

describe('Session surveillée et fermeture', () => {
  it('surveillée : un écart exclut le participant, le professeur le voit', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id, surveillee: true }).expect(201);
    await lancerTest(s);
    const { agent, depart: d } = await entrer(s, 'Omar');
    await agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(200);
    const res = await agent.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: [] }).expect(409);
    assert.equal(res.body.code, 'EXCLU');
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants[0].statut, 'EXCLU');
    assert.deepEqual(live.participants[0].incidents.map((i) => i.type), ['ONGLET_CACHE']);
  });

  it('non surveillée : un écart n’exclut pas, il alerte le professeur (une alerte par départ)', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    await lancerTest(s);
    const { agent, depart: d } = await entrer(s, 'Libre');
    const { body } = await agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(200);
    assert.equal(body.exclue, false);
    await agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(200);   // doublon immédiat
    await agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'COPIE' }).expect(200);
    await agent.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: [] }).expect(200);
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    const p = live.participants[0];
    assert.equal(p.statut, 'EN_COURS');
    assert.deepEqual(p.incidents.map((i) => [i.type, i.exclusion]), [['ONGLET_CACHE', false], ['COPIE', false]]);
    await invite().post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(404);
  });

  it('surveillée : une tentative de copie est notée mais n’exclut pas', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id, surveillee: true }).expect(201);
    await lancerTest(s);
    const { agent, depart: d } = await entrer(s, 'Copieur');
    const { body } = await agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'COPIE' }).expect(200);
    assert.equal(body.exclue, false);
    await agent.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }).expect(200);
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants[0].statut, 'EXCLU');
    assert.deepEqual(live.participants[0].incidents.map((i) => [i.type, i.exclusion]), [['COPIE', false], ['ONGLET_CACHE', true]]);
  });

  it('fermer : plus personne ne rejoint, les parties en cours s’arrêtent', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    await lancerTest(s);
    await entrer(s, 'Ines');
    await prof.post(`${API}/createur/sessions/${s.id}/fermer`).expect(204);
    await rejoindre(invite(), s.code, 'Trop tard').expect(404);
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants[0].statut, 'TERMINE');
    await prof.post(`${API}/createur/sessions/${s.id}/fermer`).expect(409);
  });
});

describe('Personnages, réactions et suivi de la salle', () => {
  it('chacun a un personnage ; on peut le changer avant de commencer, pas après', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    const a = invite();
    await rejoindre(a, s.code, 'Zoé').expect(201);
    const { body: avant } = await a.get(`${API}/sessions/participant`).expect(200);
    assert.ok(avant.avatar >= 0 && avant.avatar <= 9999);
    await a.patch(`${API}/sessions/participant`).send({ avatar: 1234 }).expect(204);
    assert.equal((await a.get(`${API}/sessions/participant`)).body.avatar, 1234);
    await a.patch(`${API}/sessions/participant`).send({ avatar: 10000 }).expect(400);
    await a.patch(`${API}/sessions/participant`).send({ avatar: 'chat' }).expect(400);
    await invite().patch(`${API}/sessions/participant`).send({ avatar: 1 }).expect(404);
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants[0].avatar, 1234);

    await lancerTest(s);
    await commencer(a).expect(201);
    const res = await a.patch(`${API}/sessions/participant`).send({ avatar: 5 }).expect(409);
    assert.equal(res.body.code, 'DEJA_COMMENCE');
  });

  it('une réaction est visible par la salle et par le professeur ; réactions inconnues refusées', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id }).expect(201);
    const a = invite();
    const b = invite();
    await rejoindre(a, s.code, 'Réa').expect(201);
    await rejoindre(b, s.code, 'Bob').expect(201);
    await a.post(`${API}/sessions/participant/reaction`).send({ reaction: 'feu' }).expect(204);
    await a.post(`${API}/sessions/participant/reaction`).send({ reaction: 'bombe' }).expect(400);
    const { body: vu } = await b.get(`${API}/sessions/participant`).expect(200);
    assert.equal(vu.participants.find((p) => p.nom === 'Réa').reaction, 'feu');
    assert.equal(vu.participants.find((p) => p.nom === 'Bob').reaction, null);
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants.find((p) => p.nom === 'Réa').reaction, 'feu');
  });

  it('une fois fini (ou exclu), on suit la progression et les scores des autres', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id, surveillee: true }).expect(201);
    await lancerTest(s);
    const { agent: exclu, depart: d } = await entrer(s, 'Sortie');
    const { agent: joue } = await entrer(s, 'Encore');
    const { body: pendant } = await joue.get(`${API}/sessions/participant`).expect(200);
    assert.equal(pendant.participants[0].score, undefined);                 // en plein test : pas les scores des autres

    await exclu.post(`${API}/parties/${d.partieId}/incidents`).send({ type: 'PLEIN_ECRAN_QUITTE' }).expect(200);
    const { body: suivi } = await exclu.get(`${API}/sessions/participant`).expect(200);
    assert.equal(suivi.exclu, true);
    assert.equal(suivi.raison, 'PLEIN_ECRAN_QUITTE');
    assert.equal(suivi.partieTerminee, true);
    const autre = suivi.participants.find((p) => p.nom === 'Encore');
    assert.equal(autre.commence, true);
    assert.equal(autre.termine, false);
    assert.equal(autre.repondues, 0);
    assert.equal(suivi.participants.find((p) => p.nom === 'Sortie').exclu, true);
  });

  it('un exclu ne revient pas dans la même session sous un autre nom (même navigateur)', async () => {
    const { body: s } = await lancer({ quizId: brouillon.id, surveillee: true }).expect(201);
    await lancerTest(s);
    const { agent, depart } = await entrer(s, 'Malin');
    await agent.post(`${API}/parties/${depart.partieId}/incidents`).send({ type: 'PAGE_QUITTEE' }).expect(200);
    const res = await rejoindre(agent, s.code, 'Malin 2').expect(409);
    assert.equal(res.body.code, 'DEJA_DANS_LA_SESSION');
    // Une autre session reste possible
    const { body: s2 } = await lancer({ quizId: brouillon.id }).expect(201);
    await rejoindre(agent, s2.code, 'Malin').expect(201);
  });
});

describe('Connectés, doublons, temps ajouté', () => {
  it('compte les connectés : un participant silencieux depuis 10 s n’est plus « en ligne »', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const a = invite();
    const b = invite();
    await rejoindre(a, s.code, 'Amina').expect(201);
    await rejoindre(b, s.code, 'Karim').expect(201);
    let { body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(body.connectes, 2);
    assert.ok(body.participants.every((p) => p.enLigne), JSON.stringify(body.participants.map((p) => [p.nom, p.enLigne])));
    await requete(`UPDATE participant SET vu_le = now() - interval '30 seconds' WHERE nom = 'Karim' AND session_id = $1`, [s.id]);
    ({ body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200));
    assert.equal(body.connectes, 1);
    assert.equal(body.participants.find((p) => p.nom === 'Karim').enLigne, false);
    // Il revient (sa page interroge la salle) : de nouveau en ligne
    await b.get(`${API}/sessions/participant`).expect(200);
    ({ body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200));
    assert.equal(body.connectes, 2);
  });

  it('signale les doublons probables (« Amina », « amina2 », « Âmina B ») et pas les autres', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    for (const nom of ['Amina', 'amina2', 'Âmina B', 'Karim', 'Lina']) await rejoindre(invite(), s.code, nom).expect(201);
    const { body } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    const doublon = Object.fromEntries(body.participants.map((p) => [p.nom, p.doublon]));
    assert.deepEqual(doublon, { Amina: true, amina2: true, 'Âmina B': true, Karim: false, Lina: false });
  });

  it('+10 s : autant de fois que nécessaire, pendant le test seulement ; le pouls renvoie le nouveau temps', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const agent = invite();
    await rejoindre(agent, s.code, 'Yanis').expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/temps`).send({ secondes: 10 }).expect(409);    // salle d'attente
    await lancerTest(s);
    const { body: d } = await commencer(agent).expect(201);
    await reculerChrono(d.partieId, 15);                                    // 15 s écoulées sur 20
    let { body: p } = await agent.get(`${API}/sessions/participant/pouls`).expect(200);
    assert.equal(p.partie.position, 1);
    assert.ok(p.partie.tempsRestant <= 5);

    const { body: r1 } = await prof.post(`${API}/createur/sessions/${s.id}/temps`).send({ secondes: 10 }).expect(200);
    assert.deepEqual([r1.ajoute, r1.total, r1.parties], [10, 10, 1]);
    const { body: r2 } = await prof.post(`${API}/createur/sessions/${s.id}/temps`).send({}).expect(200);
    assert.equal(r2.total, 20);
    ({ body: p } = await agent.get(`${API}/sessions/participant/pouls`).expect(200));
    assert.ok(p.partie.tempsRestant >= 24 && p.partie.tempsRestant <= 25, `restant ${p.partie.tempsRestant}`);
    assert.equal(p.tempsAjoute, 20);

    // La réponse arrive « après » les 20 s normales : elle compte, sans dépasser le bonus maximal
    const { body: rep } = await agent.post(`${API}/parties/${d.partieId}/reponses`)
      .send({ questionId: d.question.id, reponseIds: bonnesReponses(publie, d.question.id) }).expect(200);
    assert.equal(rep.correcte, true);
    assert.ok(rep.points <= 150 && rep.points > 100);
    assert.equal(rep.tempsRestant, 20);                                       // la question suivante : le temps normal

    await prof.post(`${API}/createur/sessions/${s.id}/temps`).send({ secondes: 3 }).expect(400);
    await prof.post(`${API}/createur/sessions/${s.id}/temps`).send({ secondes: 61 }).expect(400);
    await autreProf.post(`${API}/createur/sessions/${s.id}/temps`).send({ secondes: 10 }).expect(404);
  });

  it('le pouls : 404 RETIRE si le professeur l’a retiré', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const agent = invite();
    const { body: j } = await rejoindre(agent, s.code, 'Intrus').expect(201);
    await agent.get(`${API}/sessions/participant/pouls`).expect(200);
    await prof.delete(`${API}/createur/sessions/${s.id}/participants/${j.participantId}`).expect(204);
    const { body } = await agent.get(`${API}/sessions/participant/pouls`).expect(404);
    assert.equal(body.code, 'RETIRE');
    await invite().get(`${API}/sessions/participant/pouls`).expect(404);
  });
});

describe('Avertissements, retour, pause, appareils, fermeture automatique', () => {
  const ecart = (agent, partieId, type = 'ONGLET_CACHE') => agent.post(`${API}/parties/${partieId}/incidents`).send({ type });
  const vieillirEcarts = (partieId) => requete(`UPDATE incident SET survenu_le = survenu_le - interval '10 seconds' WHERE partie_id = $1`, [partieId]);

  it('1 avertissement puis exclusion ; les écarts rapprochés (même départ) comptent pour un', async () => {
    const { body: s } = await lancer({ quizId: publie.id, surveillee: true, avertissements: 1 }).expect(201);
    const { agent, depart } = await (async () => { const a = invite(); await rejoindre(a, s.code, 'Malik').expect(201); await lancerTest(s); const { body } = await commencer(a).expect(201); return { agent: a, depart: body }; })();
    let { body: r } = await ecart(agent, depart.partieId).expect(200);
    assert.deepEqual([r.exclue, r.avertissement, r.restants], [false, 1, 0]);
    ({ body: r } = await ecart(agent, depart.partieId, 'PLEIN_ECRAN_QUITTE').expect(200));   // le même départ
    assert.equal(r.exclue, false);
    await vieillirEcarts(depart.partieId);
    ({ body: r } = await ecart(agent, depart.partieId).expect(200));
    assert.equal(r.exclue, true);
    await lancer({ quizId: publie.id, surveillee: true, avertissements: 3 }).expect(400);
  });

  it('exclu, il demande à revenir (une fois) ; accepté, il reprend sa question ; le prochain écart l’exclut', async () => {
    const { body: s } = await lancer({ quizId: publie.id, surveillee: true }).expect(201);
    const agent = invite();
    const { body: j } = await rejoindre(agent, s.code, 'Nora').expect(201);
    await lancerTest(s);
    const { body: d } = await commencer(agent).expect(201);
    await agent.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: bonnesReponses(publie, d.question.id) }).expect(200);
    assert.equal((await ecart(agent, d.partieId)).body.exclue, true);
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${j.participantId}/retour`).send({ decision: 'ACCEPTE' }).expect(409);
    await agent.post(`${API}/sessions/participant/retour`).expect(204);
    await agent.post(`${API}/sessions/participant/retour`).expect(409);                       // une seule fois
    let { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants[0].retour, 'EN_ATTENTE');
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${j.participantId}/retour`).send({ decision: 'ACCEPTE' }).expect(204);
    const { body: e } = await agent.get(`${API}/sessions/participant`).expect(200);
    assert.deepEqual([e.retour, e.exclu, e.partieTerminee], ['ACCEPTE', false, false]);
    const { body: reprise } = await commencer(agent).expect(200);                              // pas compté comme un écart
    assert.equal(reprise.question.position, 2);
    assert.equal(reprise.score > 0, true);
    // Il peut répondre à la question reprise et passer à la suivante
    const { body: r2 } = await agent.post(`${API}/parties/${d.partieId}/reponses`)
      .send({ questionId: reprise.question.id, reponseIds: bonnesReponses(publie, reprise.question.id) }).expect(200);
    assert.equal(r2.correcte, true);
    assert.equal(r2.questionSuivante.position, 3);
    await vieillirEcarts(d.partieId);
    assert.equal((await ecart(agent, d.partieId)).body.exclue, true);
    ({ body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200));
    assert.equal(live.participants[0].statut, 'EXCLU');
  });

  it('refusé : il reste exclu, avec son score', async () => {
    const { body: s } = await lancer({ quizId: publie.id, surveillee: true }).expect(201);
    const agent = invite();
    const { body: j } = await rejoindre(agent, s.code, 'Sami').expect(201);
    await lancerTest(s);
    const { body: d } = await commencer(agent).expect(201);
    await agent.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: bonnesReponses(publie, d.question.id) }).expect(200);
    await ecart(agent, d.partieId).expect(200);
    await agent.post(`${API}/sessions/participant/retour`).expect(204);
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${j.participantId}/retour`).send({ decision: 'NON' }).expect(400);
    await prof.post(`${API}/createur/sessions/${s.id}/participants/${j.participantId}/retour`).send({ decision: 'REFUSE' }).expect(204);
    const { body: e } = await agent.get(`${API}/sessions/participant`).expect(200);
    assert.deepEqual([e.retour, e.exclu], ['REFUSE', true]);
    assert.ok(e.score > 0);
  });

  it('pause : réponses refusées, chrono gelé ; à la reprise, le temps restant est le même', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const agent = invite();
    await rejoindre(agent, s.code, 'Paul').expect(201);
    await prof.post(`${API}/createur/sessions/${s.id}/pause`).expect(409);                    // pas encore lancé
    await lancerTest(s);
    const { body: d } = await commencer(agent).expect(201);
    await reculerChrono(d.partieId, 5);
    await prof.post(`${API}/createur/sessions/${s.id}/pause`).expect(204);
    await prof.post(`${API}/createur/sessions/${s.id}/pause`).expect(409);
    let { body: p } = await agent.get(`${API}/sessions/participant/pouls`).expect(200);
    assert.equal(p.pause, true);
    const restant = p.partie.tempsRestant;
    // 30 s de pause s'écoulent (on recule l'horloge de la partie ET le début de la pause)
    await requete(`UPDATE partie SET question_envoyee_le = question_envoyee_le - interval '30 seconds' WHERE id = $1`, [d.partieId]);
    await requete(`UPDATE session SET en_pause_le = en_pause_le - interval '30 seconds' WHERE id = $1`, [s.id]);
    ({ body: p } = await agent.get(`${API}/sessions/participant/pouls`).expect(200));
    assert.ok(p.partie.tempsRestant >= 14 && p.partie.tempsRestant <= 15, `restant ${p.partie.tempsRestant}`);
    const { body: refus } = await agent.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: [] }).expect(409);
    assert.equal(refus.code, 'EN_PAUSE');
    await prof.post(`${API}/createur/sessions/${s.id}/reprendre`).expect(204);
    ({ body: p } = await agent.get(`${API}/sessions/participant/pouls`).expect(200));
    assert.equal(p.pause, false);
    assert.ok(Math.abs(p.partie.tempsRestant - restant) <= 1, `${p.partie.tempsRestant} vs ${restant}`);
    await agent.post(`${API}/parties/${d.partieId}/reponses`).send({ questionId: d.question.id, reponseIds: [] }).expect(200);
  });

  it('appareils modifiables dans la salle ; un élève dont l’appareil n’est plus permis ne peut pas commencer', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const pc = invite();
    const tel = invite();
    await rejoindre(pc, s.code, 'Sur PC', UA.ORDINATEUR).expect(201);
    await rejoindre(tel, s.code, 'Sur tel', UA.TELEPHONE).expect(201);
    const { body } = await prof.patch(`${API}/createur/sessions/${s.id}`).send({ appareils: ['TELEPHONE'] }).expect(200);
    assert.deepEqual(body.appareils, ['TELEPHONE']);
    const { body: e } = await pc.get(`${API}/sessions/participant`).expect(200);
    assert.equal(e.appareilAutorise, false);
    const { body: live } = await prof.get(`${API}/createur/sessions/${s.id}`).expect(200);
    assert.equal(live.participants.find((x) => x.nom === 'Sur PC').appareilAutorise, false);
    await lancerTest(s);
    const { body: refus } = await commencer(pc).expect(403);
    assert.equal(refus.code, 'APPAREIL_INTERDIT');
    await commencer(tel).expect(201);
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ appareils: ['ORDINATEUR'] }).expect(409);   // déjà lancé
    await prof.patch(`${API}/createur/sessions/${s.id}`).send({ appareils: [] }).expect(400);
  });

  it('le professeur parti depuis 2 minutes : la session se ferme toute seule, et peut être effacée', async () => {
    const { body: s } = await lancer({ quizId: publie.id }).expect(201);
    const agent = invite();
    await rejoindre(agent, s.code, 'Seul').expect(201);
    await lancerTest(s);
    await commencer(agent).expect(201);
    await requete(`UPDATE session SET hote_vu_le = now() - interval '3 minutes' WHERE id = $1`, [s.id]);
    const { body: e } = await agent.get(`${API}/sessions/participant`).expect(200);
    assert.equal(e.statut, 'FERMEE');
    assert.equal(e.partieTerminee, true);
    await prof.delete(`${API}/createur/sessions/${s.id}`).expect(204);
  });
});
