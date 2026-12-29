/** R81 — Fusos para escolher: nome legível («Lisboa»), desvio («GMT+0») e pesquisa sem acentos. Puro. */
export function tzCity(tz: string): string {
  const last = tz.split('/').pop() ?? tz;
  return last.replaceAll('_', ' ');
}

export function tzOffset(tz: string, at: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(at).find((p) => p.type === 'timeZoneName');
    const v = part?.value ?? 'GMT';
    return v === 'GMT' ? 'GMT+0' : v;
  } catch {
    return '';
  }
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Fusos cujo nome (zona ou cidade) contém o texto; vazio → todos. */
export function filterTimezones(list: string[], query: string): string[] {
  const q = fold(query.trim()).replaceAll(' ', '_');
  if (!q) return list;
  return list.filter((tz) => fold(tz).includes(q));
}
