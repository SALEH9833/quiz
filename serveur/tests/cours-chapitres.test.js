// Cours structurés : un domaine (catégorie commune), un module, des chapitres par niveau avec mini-quiz
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { API, invite, creerCompte, creerBrouillon, creerQuizPublie, viderBase, fermerConnexions } from './aide/api.js';

let admin;
let prof;
let autreProf;
let quizPublie;
let brouillon;
let quizAutre;
let domaine;
let perso;
const CHAPITRES = [
  { titre: 'Les variables', niveau: 'FACILE', contenu: 'Une variable garde une valeur.\n\n:::exercice\nDéclarez x = 3.\n:::\n\n:::solution\nlet x = 3\n:::' },
  { titre: 'Les fonctions', niveau: 'MOYEN', contenu: 'Une fonction regroupe des instructions.' },
  { titre: 'Les promesses', niveau: 'DIFFICILE', contenu: 'Une promesse représente un résultat futur.' },
];

before(async () => {
  await viderBase();
  ({ agent: admin } = await creerCompte('ADMIN'));
  ({ agent: prof } = await creerCompte('CREATEUR'));
  ({ agent: autreProf } = await creerCompte('CREATEUR'));
  quizPublie = await creerQuizPublie(prof, admin);
  brouillon = await creerBrouillon(prof);
  quizAutre = await creerQuizPublie(autreProf, admin);
  ({ body: domaine } = await admin.post(`${API}/admin/categories`).send({ nom: 'Domaine test chapitres' }).expect(201));
  ({ body: perso } = await prof.post(`${API}/createur/categories`).send({ nom: 'Perso test chapitres' }).expect(201));
});
after(fermerConnexions);

const corps = (modifs = {}) => ({
  titre: 'JavaScript de zéro', resume: 'Du plus simple au plus avancé', module: 'JavaScript', niveau: 'FACILE',
  contenu: 'Bienvenue dans ce cours.', categorieId: domaine.id, publie: true, quizIds: [],
  chapitres: CHAPITRES.map((c, i) => ({ ...c, quizId: i === 0 ? quizPublie.id : null })), ...modifs,
});

describe('Cours en chapitres', () => {
  let cours;

  it('le professeur range son cours dans un domaine et le découpe en chapitres avec mini-quiz', async () => {
    ({ body: cours } = await prof.post(`${API}/createur/cours`).send(corps()).expect(201));
    const { body: lu } = await invite().get(`${API}/cours/${cours.id}`).expect(200);
    assert.equal(lu.domaine, 'Domaine test chapitres');
    assert.equal(lu.categorieId, domaine.id);
    assert.deepEqual(lu.chapitres.map((c) => [c.ordre, c.titre, c.niveau]), [[1, 'Les variables', 'FACILE'], [2, 'Les fonctions', 'MOYEN'], [3, 'Les promesses', 'DIFFICILE']]);
    assert.equal(lu.chapitres[0].quiz.id, quizPublie.id);
    assert.ok(lu.chapitres[0].quiz.nombreQuestions > 0);
    assert.equal(lu.chapitres[1].quiz, null);
    assert.match(lu.chapitres[0].contenu, /:::solution/);
    // Pour la modification : tout revient tel quel
    const { body: edition } = await prof.get(`${API}/createur/cours/${cours.id}`).expect(200);
    assert.equal(edition.chapitres.length, 3);
    assert.equal(edition.chapitres[0].quizId, quizPublie.id);
    assert.equal(edition.categorieId, domaine.id);
  });

  it('liste : nombre de chapitres, filtre par domaine, recherche dans les titres de chapitres ; les domaines', async () => {
    const { body } = await invite().get(`${API}/cours?domaine=${domaine.id}`).expect(200);
    assert.equal(body.total, 1);
    assert.equal(body.cours[0].nombreChapitres, 3);
    assert.equal(body.cours[0].domaine, 'Domaine test chapitres');
    assert.equal((await invite().get(`${API}/cours?q=promesses`).expect(200)).body.total, 1);
    assert.equal((await invite().get(`${API}/cours?domaine=${perso.id}`).expect(200)).body.total, 0);
    const { body: domaines } = await invite().get(`${API}/cours/domaines`).expect(200);
    const d = domaines.find((x) => x.id === domaine.id);
    assert.equal(d.cours, 1);
    assert.deepEqual(d.modules, ['JavaScript']);
  });

  it('modifier remplace les chapitres (ordre, ajout, retrait) ; un quiz retiré disparaît du chapitre', async () => {
    const inverses = [CHAPITRES[2], CHAPITRES[0]].map((c) => ({ ...c, quizId: null }));
    await prof.put(`${API}/createur/cours/${cours.id}`).send(corps({ chapitres: inverses })).expect(200);
    const { body: lu } = await invite().get(`${API}/cours/${cours.id}`).expect(200);
    assert.deepEqual(lu.chapitres.map((c) => c.titre), ['Les promesses', 'Les variables']);
    // Sans chapitres : un cours simple comme avant
    await prof.put(`${API}/createur/cours/${cours.id}`).send(corps({ chapitres: [], contenu: 'x'.repeat(60) })).expect(200);
    assert.equal((await invite().get(`${API}/cours/${cours.id}`).expect(200)).body.chapitres.length, 0);
  });

  it('400 : domaine personnel ou inconnu, mini-quiz d’un autre ou brouillon, chapitre invalide, trop de chapitres', async () => {
    const refus = async (modifs) => prof.post(`${API}/createur/cours`).send(corps(modifs)).expect(400);
    await refus({ categorieId: perso.id });
    await refus({ categorieId: '00000000-0000-4000-8000-000000000000' });
    await refus({ categorieId: 'abc' });
    await refus({ chapitres: [{ ...CHAPITRES[0], quizId: quizAutre.id }] });
    await refus({ chapitres: [{ ...CHAPITRES[0], quizId: brouillon.id }] });
    await refus({ chapitres: [{ ...CHAPITRES[0], titre: 'x' }] });
    await refus({ chapitres: [{ ...CHAPITRES[0], niveau: 'EXPERT' }] });
    await refus({ chapitres: [{ ...CHAPITRES[0], contenu: 'y'.repeat(20001) }] });
    await refus({ chapitres: Array.from({ length: 31 }, (_, i) => ({ titre: `Chapitre ${i}`, contenu: '' })) });
    await refus({ chapitres: 'beaucoup' });
    // Publier : le texte des chapitres compte (l'introduction peut être courte)
    await refus({ contenu: '', chapitres: [{ titre: 'Court', contenu: 'trop court' }] });
    await prof.post(`${API}/createur/cours`).send(corps({ contenu: '', chapitres: [{ titre: 'Assez long', contenu: 'z'.repeat(60) }] })).expect(201);
  });

  it('sans domaine, c’est permis ; un gros cours (30 chapitres bien remplis) passe', async () => {
    await prof.post(`${API}/createur/cours`).send(corps({ categorieId: null })).expect(201);
    const gros = Array.from({ length: 30 }, (_, i) => ({ titre: `Chapitre ${i + 1}`, niveau: 'MOYEN', contenu: 'é'.repeat(15000) }));
    await prof.post(`${API}/createur/cours`).send(corps({ chapitres: gros })).expect(201);
  });
});

describe('Domaines des cours prêts à importer', () => {
  it('Programmation et Bases de données sont des catégories communes', async () => {
    const { body } = await invite().get(`${API}/categories`).expect(200);
    const noms = body.map((c) => c.nom);
    for (const nom of ['Programmation', 'Bases de données', 'Développement web', 'Réseau', 'Cybersécurité', 'Mathématiques']) assert.ok(noms.includes(nom), nom);
  });
});
