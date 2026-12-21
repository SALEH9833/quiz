import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, UUID_INCONNU, invite, creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions } from './aide/api.js';
import { boiteDeTest } from '../src/courriel.js';

let admin;
let prof;
let profInfo;
let autreProf;
let joueur;
let quizPublie;
let brouillon;
let quizAutre;
const CONTENU = '## Les couches\n\nLe modèle OSI a **sept couches**.\n\n- Physique\n- Liaison\n\nVoir https://exemple.com pour plus.';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof, utilisateur: profInfo } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  ({ agent: joueur } = await creerCompte('JOUEUR'));
  quizPublie = await creerQuizPublie(prof, admin);
  brouillon = await creerBrouillon(prof);
  quizAutre = await creerQuizPublie(autreProf, admin);
});
after(fermerConnexions);

describe('Cours', () => {
  let cours;

  it('le professeur écrit un brouillon : invisible du public, visible par lui', async () => {
    ({ body: cours } = await prof.post(`${API}/createur/cours`).send({
      titre: 'Le modèle OSI', resume: 'Les 7 couches', module: '  Réseaux   informatiques ', niveau: 'MOYEN', contenu: CONTENU, quizIds: [quizPublie.id],
    }).expect(201));
    assert.equal(cours.publie, false);
    await invite().get(`${API}/cours/${cours.id}`).expect(404);
    const { body: vu } = await prof.get(`${API}/cours/${cours.id}`).expect(200);
    assert.deepEqual([vu.auteur, vu.publie, vu.module], [true, false, 'Réseaux informatiques']);
    const { body: liste } = await invite().get(`${API}/cours`).expect(200);
    assert.equal(liste.total, 0);
  });

  it('400 : quiz d’un autre ou brouillon, champs invalides, publication trop courte', async () => {
    const base = { titre: 'Un cours', module: 'Réseaux', contenu: CONTENU };
    await prof.post(`${API}/createur/cours`).send({ ...base, quizIds: [quizAutre.id] }).expect(400);
    await prof.post(`${API}/createur/cours`).send({ ...base, quizIds: [brouillon.id] }).expect(400);
    await prof.post(`${API}/createur/cours`).send({ ...base, quizIds: [quizPublie.id, quizPublie.id] }).expect(400);
    await prof.post(`${API}/createur/cours`).send({ ...base, titre: 'x' }).expect(400);
    await prof.post(`${API}/createur/cours`).send({ ...base, module: '' }).expect(400);
    await prof.post(`${API}/createur/cours`).send({ ...base, niveau: 'EXPERT' }).expect(400);
    await prof.post(`${API}/createur/cours`).send({ ...base, image: 'https://exemple.com/a.png' }).expect(400);
    await prof.post(`${API}/createur/cours`).send({ ...base, contenu: 'court', publie: true }).expect(400);
    await joueur.post(`${API}/createur/cours`).send(base).expect(403);
  });

  it('publié : dans la recherche (titre, module, professeur, niveau), les modules, la page du prof ; e-mail aux abonnés', async () => {
    await joueur.post(`${API}/profs/${profInfo.pseudo}/abonnement`).send({}).expect(201);
    boiteDeTest.length = 0;
    await prof.put(`${API}/createur/cours/${cours.id}`).send({
      titre: 'Le modèle OSI', resume: 'Les 7 couches', module: 'Réseaux informatiques', niveau: 'MOYEN', contenu: CONTENU, quizIds: [quizPublie.id], publie: true,
    }).expect(200);
    for (let i = 0; i < 40 && !boiteDeTest.some((m) => m.sujet.startsWith('Nouveau cours')); i++) await attendre(25);
    assert.equal(boiteDeTest.filter((m) => m.sujet.startsWith('Nouveau cours')).length, 1);
    const { body: vu } = await invite().get(`${API}/cours/${cours.id}`).expect(200);
    assert.deepEqual([vu.quiz.length, vu.auteur, vu.professeur], [1, false, profInfo.pseudo]);
    for (const q of ['?q=osi', '?q=informatiques', `?q=${profInfo.pseudo}`, '?module=r%C3%A9seaux%20INFORMATIQUES', '?niveau=MOYEN', `?prof=${profInfo.pseudo}`]) {
      const { body } = await invite().get(`${API}/cours${q}`).expect(200);
      assert.equal(body.total, 1, q);
    }
    const { body: rien } = await invite().get(`${API}/cours?niveau=FACILE`).expect(200);
    assert.equal(rien.total, 0);
    const { body: modules } = await invite().get(`${API}/cours/modules`).expect(200);
    assert.deepEqual(modules, [{ module: 'Réseaux informatiques', cours: 1, profs: 1 }]);
    const { body: page } = await invite().get(`${API}/profs/${profInfo.pseudo}`).expect(200);
    assert.equal(page.cours.length, 1);
    const { body: fil } = await joueur.get(`${API}/mes-abonnements`).expect(200);
    assert.ok(fil.fil.some((f) => f.type === 'COURS' && f.id === cours.id));
    // Une correction ne renvoie pas d'e-mail
    boiteDeTest.length = 0;
    await prof.put(`${API}/createur/cours/${cours.id}`).send({ titre: 'Le modèle OSI (v2)', module: 'Réseaux informatiques', contenu: CONTENU, publie: true }).expect(200);
    await attendre(150);
    assert.equal(boiteDeTest.length, 0);
  });

  it('l’administration masque un cours ; seul son auteur le modifie ou le supprime', async () => {
    await autreProf.put(`${API}/createur/cours/${cours.id}`).send({ titre: 'Volé', module: 'X y', contenu: CONTENU }).expect(404);
    await prof.patch(`${API}/admin/cours/${cours.id}`).send({ masque: true }).expect(403);
    await admin.patch(`${API}/admin/cours/${cours.id}`).send({ masque: true }).expect(200);
    await invite().get(`${API}/cours/${cours.id}`).expect(404);
    const { body: vu } = await prof.get(`${API}/cours/${cours.id}`).expect(200);
    assert.equal(vu.masque, true);
    await admin.patch(`${API}/admin/cours/${UUID_INCONNU}`).send({ masque: true }).expect(404);
    await autreProf.delete(`${API}/createur/cours/${cours.id}`).expect(404);
    await prof.delete(`${API}/createur/cours/${cours.id}`).expect(204);
    await prof.get(`${API}/cours/${cours.id}`).expect(404);
  });
});
