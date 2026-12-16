import { describe, expect, it } from 'vitest';
import { durationText, formatDuration, usesMinutes } from './duration';

describe('duração', () => {
  it('cardio contínuo em minutos; o resto em segundos', () => {
    expect(usesMinutes({ id: 'Bicycling', category: 'cardio', measure: 'DURATION' })).toBe(true);
    expect(usesMinutes({ id: 'Prowler_Sprint', category: 'cardio', measure: 'DURATION' })).toBe(false);
    expect(usesMinutes({ id: 'Plank', category: 'strength', measure: 'DURATION' })).toBe(false);
  });

  it('mostra segundos até 59 s e minutos daí para cima', () => {
    expect(durationText(30)).toEqual({ key: 'seconds', n: 30 });
    expect(durationText(1200)).toEqual({ key: 'minutes', n: 20 });
    expect(durationText(90)).toEqual({ key: 'minSec', m: 1, s: 30 });
    const t = (k: string, v: Record<string, number>) => `${k}:${Object.values(v).join(',')}`;
    expect(formatDuration(1500, t)).toBe('minutes:25');
  });
});
