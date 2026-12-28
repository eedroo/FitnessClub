/**
 * R74 — Novo programa (puro, testado): que formas de começar cada conta tem e como Treinos fala delas.
 * Do zero há sempre; modelos só para quem os vê (`templatesFor`); «Criar com IA» só com a IA de utilizador oferecida
 * pelo admin (`ai.offered`, que já inclui `ai.usersEnabled`).
 */
export type NewProgramOption = 'scratch' | 'template' | 'ai';

export function newProgramOptions(o: { templates: number; aiOffered: boolean }): NewProgramOption[] {
  const out: NewProgramOption[] = ['scratch'];
  if (o.templates > 0) out.push('template');
  if (o.aiOffered) out.push('ai');
  return out;
}

/** Com uma só forma, a folha abre-a logo (sem a escolha). */
export const directStep = (opts: NewProgramOption[]): NewProgramOption | null => (opts.length === 1 ? opts[0]! : null);

/** A frase de Treinos que diz como se cria um programa só fala do que a pessoa pode usar. */
export function newProgramCopy(opts: NewProgramOption[]): 'scratch' | 'scratchTemplate' | 'scratchAi' | 'all' {
  const tpl = opts.includes('template');
  const ai = opts.includes('ai');
  return tpl && ai ? 'all' : tpl ? 'scratchTemplate' : ai ? 'scratchAi' : 'scratch';
}
