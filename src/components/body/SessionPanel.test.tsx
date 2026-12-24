// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ptPT from '../../../messages/pt-PT.json';
import type { AbstractIntlMessages } from 'next-intl';

const messages = ptPT as unknown as AbstractIntlMessages;
import { panelCompare, type PanelExercise, type PanelRest } from '@/lib/fitness/session-panel';
import { SessionPanel } from './SessionPanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const T0 = Date.parse('2026-12-24T10:00:00Z');
const legpress: PanelExercise = {
  id: 'lp',
  name: 'Leg press',
  measure: 'REPS_WEIGHT',
  done: [{ reps: 11, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 }],
  last: { date: '2026-12-17', sets: [{ reps: 11, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 }] },
};
const flexora: PanelExercise = { id: 'mf', name: 'Mesa flexora', measure: 'REPS_WEIGHT', done: [], last: { date: '2026-12-17', sets: [{ reps: 10, weightGrams: 45000 }] } };

/** Como o `SessionScreen`: depois da última série do leg press, o ecrã já mostra a mesa flexora e o descanso conta. */
function Harness({ onEnd, initial }: { onEnd: () => void; initial: PanelRest }) {
  const [rest, setRest] = useState<PanelRest>(initial);
  const counting = !!rest && Date.parse(rest.endsAt) > Date.now();
  return (
    <SessionPanel
      rest={rest}
      restKey={null}
      plannedSec={120}
      compare={panelCompare({ current: flexora, resting: legpress, counting })}
      prKinds={[]}
      onAdd={(sec) => setRest((r) => (r ? { ...r, endsAt: new Date(Date.parse(r.endsAt) + sec * 1000).toISOString() } : r))}
      onSkip={() => setRest(null)}
      onEnd={() => {
        onEnd();
        setRest(null);
      }}
    />
  );
}

let root: Root;
let host: HTMLDivElement;
let vibrate: ReturnType<typeof vi.fn>;
let sounds: number;

const render = (el: React.ReactNode) =>
  act(() => {
    root.render(
      <NextIntlClientProvider locale="pt-PT" messages={messages} timeZone="Europe/Lisbon">
        {el}
      </NextIntlClientProvider>,
    );
  });
/** Avança o relógio em passos de 250 ms, cada um no seu act: o React pinta a cada tick, como no telefone. */
const tick = async (ms: number) => {
  for (let t = 0; t < ms; t += 250) await act(() => void vi.advanceTimersByTime(Math.min(250, ms - t)));
};
const text = (sel: string) => host.querySelector(sel)?.textContent ?? '';
const titles = () => [...host.querySelectorAll('.mg-panel__title')].map((e) => e.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  sounds = 0;
  vibrate = vi.fn();
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  (window as unknown as { AudioContext: unknown }).AudioContext = class {
    currentTime = 0;
    destination = {};
    constructor() {
      sounds++;
    }
    createOscillator() {
      return { frequency: {}, connect: (x: unknown) => x, start() {}, stop() {}, onended: null };
    }
    createGain() {
      const g = { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x: unknown) => x };
      return g;
    }
    close() {}
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('SessionPanel — fim do descanso', () => {
  it('chama onEnd uma só vez apesar dos ticks; face 1 volta ao previsto; face 2 passa ao exercício novo; som e vibração uma vez', async () => {
    const onEnd = vi.fn();
    await render(<Harness onEnd={onEnd} initial={{ endsAt: new Date(T0 + 3000).toISOString(), total: 90, exerciseId: 'lp' }} />);
    // A contar: face 2 compara o exercício que acabou e diz o nome.
    expect(text('.mg-panel__clock')).toBe('0:03');
    expect(titles()[1]).toContain('Leg press');
    await tick(3000);
    expect(text('.mg-panel__clock')).toBe('Bora!');
    expect(onEnd).not.toHaveBeenCalled();
    await tick(1300); // muitos ticks de 250 ms pelo meio
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(text('.mg-panel__clock')).toBe('2:00');
    expect(host.querySelector('.mg-panel__clock--idle')).not.toBeNull();
    expect(titles()[1]).toBe('Última vez');
    await tick(10_000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(sounds).toBe(1);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('saltar antes do fim: nunca chama onEnd nem toca', async () => {
    const onEnd = vi.fn();
    await render(<Harness onEnd={onEnd} initial={{ endsAt: new Date(T0 + 3000).toISOString(), total: 90, exerciseId: 'lp' }} />);
    await act(() => (host.querySelector('[aria-label="Saltar o descanso"]') as HTMLButtonElement).click());
    await tick(6000);
    expect(onEnd).not.toHaveBeenCalled();
    expect(sounds).toBe(0);
  });

  it('+30 s a contar: o fim passa para depois e continua a chegar uma vez', async () => {
    const onEnd = vi.fn();
    await render(<Harness onEnd={onEnd} initial={{ endsAt: new Date(T0 + 3000).toISOString(), total: 90, exerciseId: 'lp' }} />);
    await act(() => (host.querySelector('[aria-label="Mais 30 segundos de descanso"]') as HTMLButtonElement).click());
    await tick(4500);
    expect(onEnd).not.toHaveBeenCalled();
    await tick(30_000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});

describe('SessionPanel — última vez', () => {
  const show = (sets: PanelExercise['last']) =>
    render(<SessionPanel rest={null} restKey={null} plannedSec={120} compare={panelCompare({ current: { ...flexora, last: sets }, resting: null, counting: false })} prKinds={[]} onAdd={() => {}} onSkip={() => {}} onEnd={() => {}} />);

  it('cargas diferentes: a carga de cada série', async () => {
    await show({ date: '2026-12-17', sets: [{ reps: 16, weightGrams: 18000 }, { reps: 10, weightGrams: 25000 }, { reps: 10, weightGrams: 25000 }] });
    expect(text('.mg-panel__last-sets')).toBe('18 × 16 · 25 × 10 · 25 × 10');
    expect(text('.mg-panel__last .mg-panel__meta')).not.toContain('kg');
  });

  it('a mesma carga: reps e a carga uma vez', async () => {
    await show({ date: '2026-12-17', sets: [{ reps: 11, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 }] });
    expect(text('.mg-panel__last-sets')).toBe('11 · 11');
    expect(text('.mg-panel__last .mg-panel__meta')).toMatch(/^160 kg, /);
  });
});
