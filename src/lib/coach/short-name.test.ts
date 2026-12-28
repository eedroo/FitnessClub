import { expect, it } from 'vitest';
import { shortName } from './short-name';

it('primeiro nome, sem cortar títulos nem iniciais', () => {
  expect(shortName('Eduardo Dias')).toBe('Eduardo');
  expect(shortName('Dr. Rui Costa')).toBe('Dr. Rui Costa');
  expect(shortName('PT Ana')).toBe('PT Ana');
  expect(shortName(' Inês ')).toBe('Inês');
});
