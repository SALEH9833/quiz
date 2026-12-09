import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, UUID_INCONNU, invite, creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions,
} from './aide/api.js';

let publie;
let brouillon;
const visiteur = invite();
const catalogue = (query = '') => visiteur.get(`${API}/quiz${query}`);

before(async () => {
  await viderBase();
  const { agent: admin } = await creerCompte('ADMIN');
  const { agent: createur } = await creerCompte('CREATEUR');
  publie = await creerQuizPublie(createur, admin, { titre: 'Les bases de JavaScript', niveau: 'FACILE' });
  await creerQuizPublie(createur, admin, { titre: 'Réseaux avancés', niveau: 'DIFFICILE' });
  brouillon = await creerBrouillon(createur, { titre: 'Brouillon secret' });
});
after(fermerConnexions);

describe('Catalogue public (BF-P01, BF-P02, RG-02)', () => {
  it('seuls les quiz publiés apparaissent', async () => {
    const res = await catalogue().expect(200);
    assert.equal(res.body.total, 2);
    assert.equal(res.body.page, 1);
    assert.equal(res.body.pages, 1);
    assert.ok(!res.body.quiz.some((q) => q.id === brouillon.id));
  });

  it('filtre par niveau et par catégorie', async () => {
    const res = await catalogue('?niveau=DIFFICILE').expect(200);
    assert.deepEqual(res.body.quiz.map((q) => q.titre), ['Réseaux avancés']);
    const parCategorie = await catalogue(`?categorie=${publie.categorieId}`).expect(200);
    assert.equal(parCategorie.body.total, 2);
  });

  it('recherche sans tenir compte des majuscules', async () => {
    const res = await catalogue('?q=JAVASCRIPT').expect(200);
    assert.equal(res.body.total, 1);
  });

  it('% et _ sont cherchés tels quels, pas comme jokers', async () => {
    assert.equal((await catalogue('?q=%25').expect(200)).body.total, 0);
    assert.equal((await catalogue('?q=_').expect(200)).body.total, 0);
  });

  it("une tentative d'injection SQL ne trouve rien et ne casse rien", async () => {
    const res = await catalogue(`?q=${encodeURIComponent("' OR 1=1 --")}`).expect(200);
    assert.equal(res.body.total, 0);
  });

  const invalides = [
    ['niveau inconnu', '?niveau=EXPERT'],
    ['paramètre en double', '?niveau=FACILE&niveau=MOYEN'],
    ['page 0', '?page=0'],
    ['page non entière', '?page=1.5'],
    ['page trop grande', '?page=1001'],
    ['recherche trop longue', `?q=${'a'.repeat(101)}`],
    ['catégorie mal formée', '?categorie=abc'],
  ];
  for (const [nom, query] of invalides) {
    it(`400 : ${nom}`, async () => {
      await catalogue(query).expect(400);
    });
  }

  it('page au-delà de la fin : liste vide', async () => {
    const res = await catalogue('?page=2').expect(200);
    assert.deepEqual(res.body.quiz, []);
    assert.equal(res.body.total, 2);
  });
});

describe('Fiche publique (BF-P03, BNF-03)', () => {
  it('aucune question ni réponse, durée estimée calculée', async () => {
    const res = await visiteur.get(`${API}/quiz/${publie.id}`).expect(200);
    assert.equal(res.body.nombreQuestions, 5);
    assert.equal(res.body.dureeEstimeeSecondes, 5 * 20);
    assert.equal(res.body.questions, undefined);
    assert.doesNotMatch(JSON.stringify(res.body), /estCorrecte|est_correcte/);
  });

  it('404 pour un brouillon ou un quiz inconnu', async () => {
    await visiteur.get(`${API}/quiz/${brouillon.id}`).expect(404);
    await visiteur.get(`${API}/quiz/${UUID_INCONNU}`).expect(404);
  });
});
