import { describe, expect, it } from 'vitest';
import { capitalize, fold, itemKey, singularWord } from '../../src/domain/text';

describe('fold', () => {
  it('retire accents, casse et espaces superflus', () => {
    expect(fold('  Crème   Fraîche ')).toBe('creme fraiche');
    expect(fold('Œufs')).toBe('oeufs');
  });
});

describe('singularWord', () => {
  it.each([
    ['pommes', 'pomme'],
    ['gâteaux', 'gâteau'],
    ['chevaux', 'cheval'],
    ['riz', 'riz'],
    ['ananas', 'ananas'],
    ['os', 'os'],
    ['noix', 'noi'],
  ])('%s → %s', (a, b) => expect(singularWord(a)).toBe(b));
});

describe('itemKey', () => {
  it('rapproche singulier et pluriel', () => {
    expect(itemKey('Pommes de terre')).toBe(itemKey('pomme de terre'));
    expect(itemKey('Œufs')).toBe(itemKey('oeuf'));
    expect(itemKey('Tomates cerises')).toBe(itemKey('tomate cerise'));
  });
  it('ne touche pas aux petits mots', () => {
    expect(itemKey('jus de pommes')).toBe('jus de pomme');
  });
});

describe('capitalize', () => {
  it('met une majuscule initiale', () => {
    expect(capitalize(' éponges')).toBe('Éponges');
    expect(capitalize('')).toBe('');
  });
});
