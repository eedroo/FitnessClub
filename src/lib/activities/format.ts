/** R78: duração em texto curto («35 min», «1 h», «1 h 30»), com as mensagens `activities.duration*`. Puro. */
export function formatDurationShort(min: number, t: (k: 'durationMin' | 'durationH' | 'durationHm', v: Record<string, number | string>) => string): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return t('durationMin', { n: m });
  if (!m) return t('durationH', { h });
  return t('durationHm', { h, m: String(m).padStart(2, '0') });
}
