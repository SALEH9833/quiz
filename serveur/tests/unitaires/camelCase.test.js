import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { enCamelCase } from '../../src/middlewares/camelCase.js';

describe('enCamelCase', () => {
  it('convertit les clés snake_case', () => {
    assert.deepEqual(enCamelCase({ temps_par_question: 20, cree_le: 'x' }), { tempsParQuestion: 20, creeLe: 'x' });
  });

  it('descend dans les objets et les tableaux', () => {
    const entree = { liste: [{ est_correcte: true, sous_objet: { nombre_questions: 5 } }] };
    assert.deepEqual(enCamelCase(entree), { liste: [{ estCorrecte: true, sousObjet: { nombreQuestions: 5 } }] });
  });

  it('laisse intacts les dates, les textes, null et les nombres', () => {
    const date = new Date('2026-01-01');
    const sortie = enCamelCase({ publie_le: date, motif_refus: null, texte_libre: 'garder_ce_texte' });
    assert.equal(sortie.publieLe, date);
    assert.equal(sortie.motifRefus, null);
    assert.equal(sortie.texteLibre, 'garder_ce_texte');   // seules les CLÉS changent
    assert.equal(enCamelCase(null), null);
    assert.equal(enCamelCase(42), 42);
  });

  it('gère les chiffres après le tiret bas', () => {
    assert.deepEqual(enCamelCase({ question_2: 1 }), { question2: 1 });
  });
});
