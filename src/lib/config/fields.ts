import { DEFAULT_CONFIG, mergeConfig, type AppConfig } from './config';

/**
 * Campos da configuração que o admin edita num formulário (sem JSON). Cada campo aponta para um caminho em
 * `AppConfig`; o guardado é só o que difere dos valores por omissão. Para expor um valor novo no admin,
 * acrescenta-o aqui. Área interna: rótulos em PT-PT no código. Puro: testável sem base.
 */
export interface ConfigField {
  path: string; // ex.: 'coach.freeSeats'
  label: string;
  hint?: string;
  scale?: number; // mostrado dividido por isto (ex.: bytes → MB)
  unit?: string;
  max?: number; // no valor mostrado
}

export interface ConfigGroup {
  title: string;
  note?: string;
  fields: ConfigField[];
}

const MB = 1024 * 1024;

export const CONFIG_GROUPS: ConfigGroup[] = [
  {
    title: 'Plano grátis (utilizadores)',
    fields: [
      { path: 'paywall.enabled', label: 'Limites do plano grátis ativos', hint: 'Desligado: ninguém é bloqueado.' },
      { path: 'paywall.freePrograms', label: 'Programas próprios', max: 100 },
      { path: 'paywall.freeWorkoutsPerProgram', label: 'Treinos por programa', max: 100 },
      { path: 'paywall.freeCustomExercises', label: 'Exercícios personalizados', max: 500 },
      { path: 'paywall.freeChartMonths', label: 'Meses de histórico nos gráficos', unit: 'meses', max: 120 },
      { path: 'paywall.freeProgressionWorkouts', label: 'Treinos com progressão e comparação', max: 1000 },
    ],
  },
  {
    title: 'Conta',
    fields: [
      {
        path: 'account.emailVerification',
        label: 'Verificação de email',
        hint: 'Ligar só com o envio de emails (Resend) a funcionar. Desligado: sem o aviso «confirma o teu email» e sem enviar o email de confirmação no registo.',
      },
    ],
  },
  {
    title: 'IA',
    fields: [
      { path: 'ai.usersEnabled', label: 'IA para os utilizadores', hint: 'Desligado: só o coach usa IA (programa gerado e análises somem para todos).' },
      { path: 'ai.coachMonthlyQuota', label: 'Coach pago: programas gerados pela IA por mês', max: 1000 },
    ],
  },
  {
    title: 'Coach grátis',
    note: 'Resumos semanais e o relatório mensal (um por aluno e por mês) estão incluídos e não contam. Pedidos que falham não contam.',
    fields: [
      { path: 'coach.freeSeats', label: 'Alunos ativos', max: 100 },
      { path: 'coach.freeAiPerMonth', label: 'Programas gerados pela IA por mês', max: 100 },
      { path: 'coach.freeLibraryPrograms', label: 'Programas na biblioteca', max: 100 },
    ],
  },
  {
    title: 'Coach (geral)',
    fields: [
      { path: 'coach.defaultSeats', label: 'Vagas de um coach novo', hint: 'Valem quando o coach tem plano pago; muda por coach em Coaches.', max: 500 },
      { path: 'coach.chatPerDay', label: 'Mensagens de chat por pessoa por dia', max: 5000 },
      { path: 'coach.ticketsPerDay', label: 'Chamados por aluno por dia', max: 500 },
      { path: 'coach.reminderPerDay', label: '«Lembrar de treinar» por aluno por dia', max: 20 },
      { path: 'coach.alertDaysWithoutTraining', label: 'Alerta: dias sem treinar', unit: 'dias', max: 60 },
      { path: 'coach.alertDropPct', label: 'Alerta: queda de frequência', unit: '%', max: 100 },
      { path: 'coach.chatPollSec', label: 'Atualização do chat', unit: 's', max: 600 },
      { path: 'coach.panelPollSec', label: 'Atualização dos painéis do coach', unit: 's', max: 3600 },
    ],
  },
  {
    title: 'Ficheiros',
    fields: [
      { path: 'coach.imageMaxBytes', label: 'Foto: tamanho máximo', scale: MB, unit: 'MB', max: 50 },
      { path: 'coach.videoMaxBytes', label: 'Vídeo: tamanho máximo', scale: MB, unit: 'MB', max: 200 },
      { path: 'coach.videoMaxSec', label: 'Vídeo: duração máxima', unit: 's', max: 300 },
      { path: 'coach.documentMaxBytes', label: 'Documento: tamanho máximo', scale: MB, unit: 'MB', max: 50 },
      { path: 'coach.mediaLinkTtlSec', label: 'Validade dos links privados', unit: 's', max: 86400 },
    ],
  },
];

export const CONFIG_FIELDS: ConfigField[] = CONFIG_GROUPS.flatMap((g) => g.fields);

type Plain = Record<string, unknown>;

export function configValue(cfg: AppConfig, path: string): number | boolean {
  return path.split('.').reduce<unknown>((o, k) => (o as Plain)[k], cfg) as number | boolean;
}

/** Valores mostrados no formulário (já na unidade do campo). */
export function formValues(cfg: AppConfig): Record<string, number | boolean> {
  return Object.fromEntries(
    CONFIG_FIELDS.map((f) => {
      const v = configValue(cfg, f.path);
      return [f.path, typeof v === 'number' && f.scale ? Math.round((v / f.scale) * 100) / 100 : v];
    }),
  );
}

/**
 * Do formulário para o que se guarda: valida cada campo (tipo, ≥ 0, máximo) e devolve só o que difere dos valores
 * por omissão, mantendo o que já estava guardado fora do formulário. `null` = algum valor inválido.
 */
export function configFromForm(input: Record<string, unknown>, stored: unknown): { value: Plain; error: null } | { value: null; error: string } {
  const out: Plain = JSON.parse(JSON.stringify(typeof stored === 'object' && stored !== null && !Array.isArray(stored) ? stored : {}));
  for (const f of CONFIG_FIELDS) {
    const def = configValue(DEFAULT_CONFIG, f.path);
    const raw = input[f.path];
    let v: number | boolean;
    if (typeof def === 'boolean') {
      if (typeof raw !== 'boolean') return { value: null, error: `Valor inválido: ${f.label}.` };
      v = raw;
    } else {
      if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || (f.max !== undefined && raw > f.max)) {
        return { value: null, error: `Valor inválido: ${f.label}${f.max !== undefined ? ` (0 a ${f.max})` : ''}.` };
      }
      v = f.scale ? Math.round(raw * f.scale) : Math.round(raw * 100) / 100;
      if (!f.scale && Number.isInteger(def)) v = Math.round(raw);
    }
    const keys = f.path.split('.');
    const last = keys.pop()!;
    let node = out;
    for (const k of keys) {
      if (typeof node[k] !== 'object' || node[k] === null) node[k] = {};
      node = node[k] as Plain;
    }
    if (v === def) delete node[last];
    else node[last] = v;
  }
  // Limpa grupos vazios e confirma que o resultado lê bem.
  for (const [k, v] of Object.entries(out)) if (typeof v === 'object' && v !== null && Object.keys(v).length === 0) delete out[k];
  mergeConfig(out);
  return { value: out, error: null };
}
