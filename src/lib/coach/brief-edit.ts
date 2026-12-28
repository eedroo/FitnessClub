import { BRIEF_MINUTES, suggestSplit, type Brief, type BriefSuggestion, type Split } from './brief';

/**
 * R75 — Perguntas antes da IA (puro): o que o coach mudou face à sugestão, a divisão que acompanha os treinos por
 * semana, as opções de minutos, o limite de músculos e o motivo de o botão «Gerar rascunho» estar desligado.
 */
export type BriefField = 'split' | 'days' | 'minutes' | 'emphasis' | 'focus';
export const FOCUS_MAX = 5;

/** Sugestão do momento: a divisão (e o porquê) recalculam-se com os treinos por semana escolhidos. */
export function liveSuggestion(base: BriefSuggestion, days: number, level: string): BriefSuggestion {
  if (days === base.brief.daysPerWeek) return base;
  const s = suggestSplit(days, level);
  return { brief: { ...base.brief, split: s.split }, why: { ...base.why, split: s.why } };
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Respostas diferentes da sugestão (a divisão compara com a sugestão para os treinos escolhidos). */
export function changedFields(brief: Brief, base: BriefSuggestion, level: string): BriefField[] {
  const live = liveSuggestion(base, brief.daysPerWeek, level).brief;
  const out: BriefField[] = [];
  if (brief.split !== live.split) out.push('split');
  if (brief.daysPerWeek !== base.brief.daysPerWeek) out.push('days');
  if (brief.sessionMinutes !== base.brief.sessionMinutes) out.push('minutes');
  if (brief.emphasis !== base.brief.emphasis) out.push('emphasis');
  if (!sameSet(brief.focusMuscles, base.brief.focusMuscles)) out.push('focus');
  return out;
}

/** Há alguma coisa por gerar além da sugestão (respostas ou notas)? */
export function briefDirty(brief: Brief, base: BriefSuggestion, level: string): boolean {
  return changedFields(brief, base, level).length > 0 || brief.notes.trim() !== '';
}

/**
 * Mudar os treinos por semana: a divisão sugerida recalcula-se. Se o coach ainda não escolheu a divisão (está igual à
 * sugestão do momento), ela acompanha; se já a escolheu, fica a dele.
 */
export function withDays(brief: Brief, base: BriefSuggestion, days: number, level: string): Brief {
  const chosen = brief.split !== liveSuggestion(base, brief.daysPerWeek, level).brief.split;
  const next = liveSuggestion(base, days, level).brief.split;
  return { ...brief, daysPerWeek: days, split: chosen ? brief.split : next };
}

/** Para a folha dos treinos: o que acontece à divisão se guardar `days` (nada, acompanha, ou só muda a sugestão). */
export function splitPreview(brief: Brief, base: BriefSuggestion, days: number, level: string): { kind: 'none' } | { kind: 'follows' | 'kept'; suggested: Split } {
  const now = liveSuggestion(base, brief.daysPerWeek, level).brief.split;
  const next = liveSuggestion(base, days, level).brief.split;
  if (next === now) return { kind: 'none' };
  return { kind: brief.split !== now ? 'kept' : 'follows', suggested: next };
}

/** Minutos: as opções de sempre, mais o valor da anamnese quando não é nenhuma delas. */
export function minuteOptions(suggested: number): number[] {
  return [...new Set([...BRIEF_MINUTES, suggested])].sort((a, b) => a - b);
}

/** Músculos em foco: tocar tira ou junta; ao 6.º não junta e diz que chegou ao máximo. */
export function toggleFocus<T extends string>(list: T[], m: T): { list: T[]; full: boolean } {
  if (list.includes(m)) return { list: list.filter((x) => x !== m), full: false };
  if (list.length >= FOCUS_MAX) return { list, full: true };
  return { list: [...list, m], full: false };
}

export type GenerateBlock = 'pending' | 'noAi' | 'quota';

/** Porque é que «Gerar rascunho» está desligado (ou `null`): pedido em curso, IA indisponível, sem gerações. */
export function generateBlock(s: { available: boolean; quotaAllowed: boolean; pending: number }): GenerateBlock | null {
  if (s.pending > 0) return 'pending';
  if (!s.available) return 'noAi';
  if (!s.quotaAllowed) return 'quota';
  return null;
}
