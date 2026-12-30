// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import ptPT from '../../../messages/pt-PT.json';
import { ExerciseHeader, targetKey } from './ExerciseHeader';

vi.mock('@/components/ui/Link', () => ({ default: (p: { href: string; children?: React.ReactNode } & Record<string, unknown>) => <a {...p} /> }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('meta do exercício no treino', () => {
  it('faixa, número fixo, segundos ou nada', () => {
    expect(targetKey({ repsMin: 8, repsMax: 12, sec: null })).toEqual({ key: 'targetRange', values: { min: 8, max: 12 } });
    expect(targetKey({ repsMin: 10, repsMax: 10, sec: null })).toEqual({ key: 'targetReps', values: { n: 10 } });
    expect(targetKey({ repsMin: null, repsMax: 15, sec: null })).toEqual({ key: 'targetReps', values: { n: 15 } });
    expect(targetKey({ repsMin: null, repsMax: null, sec: 30 })).toEqual({ key: 'targetSec', values: { n: 30 } });
    expect(targetKey({ repsMin: null, repsMax: null, sec: null })).toBeNull();
  });

  it('mostra a meta ao lado da série e o nome abre o exercício', () => {
    const el = document.createElement('div');
    act(() =>
      createRoot(el).render(
        <NextIntlClientProvider locale="pt-PT" messages={ptPT as unknown as AbstractIntlMessages}>
          <ExerciseHeader id="supino" name="Supino reto" thumb={null} setNo={1} totalSets={3} tier={null} target={{ repsMin: 8, repsMax: 12, sec: null }} />
        </NextIntlClientProvider>,
      ),
    );
    expect(el.querySelector('.mg-ex-header__set')!.textContent).toBe('Série 1 de 3 · Meta: 8–12 reps');
    const links = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/exercises/supino', '/exercises/supino']);
    expect(el.querySelector('h1 a')!.textContent).toBe('Supino reto');
  });
});
