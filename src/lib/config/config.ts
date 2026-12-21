/**
 * Configuração do app (Módulo Coach e limites). Os valores por omissão vivem aqui; o admin guarda só o que muda
 * em `AppSetting` (chave `config`), e a leitura funde as duas coisas. Puro: testável sem base.
 */
export interface AppConfig {
  paywall: {
    enabled: boolean; // desligado: os limites existem mas ninguém é bloqueado
    freePrograms: number;
    freeWorkoutsPerProgram: number;
    freeChartMonths: number;
    freeCustomExercises: number;
    freeProgressionWorkouts: number; // progressão e comparação só nos primeiros N treinos
  };
  coach: {
    defaultSeats: number;
    consentVersion: string;
    chatPerDay: number; // mensagens por pessoa por dia (anti-abuso)
    ticketsPerDay: number;
    imageMaxBytes: number;
    videoMaxBytes: number;
    videoMaxSec: number;
    reminderPerDay: number; // «Lembrar de treinar» por aluno por dia
    alertDaysWithoutTraining: number;
    alertDropPct: number; // queda de frequência (%) face às 4 semanas anteriores
    chatPollSec: number; // atualização do chat só com o ecrã aberto
    panelPollSec: number; // painéis do coach só com o ecrã aberto
    freeLibraryPrograms: number; // coach sem plano pago: programas na biblioteca
    freeAiPerMonth: number; // coach sem plano pago: gerações de programa pela IA por mês
    freeSeats: number; // coach sem plano pago: alunos ativos
    mediaLinkTtlSec: number; // validade dos links privados de fotos, vídeos e documentos
    documentMaxBytes: number;
  };
  ai: {
    coachMonthlyQuota: number; // coach com plano pago: gerações de programa pela IA por mês
    usersEnabled: boolean; // IA para os utilizadores (programa e análises); desligado: só o coach usa IA
  };
  account: {
    emailVerification: boolean; // desligado (sem envio de email ligado): sem aviso nem pedido de verificação
  };
}

export const DEFAULT_CONFIG: AppConfig = {
  paywall: {
    enabled: true,
    freePrograms: 2,
    freeWorkoutsPerProgram: 5,
    freeChartMonths: 3,
    freeCustomExercises: 10,
    freeProgressionWorkouts: 10,
  },
  coach: {
    defaultSeats: 3,
    consentVersion: '2026-12-v1',
    chatPerDay: 200,
    ticketsPerDay: 10,
    imageMaxBytes: 8 * 1024 * 1024,
    videoMaxBytes: 40 * 1024 * 1024,
    videoMaxSec: 30,
    reminderPerDay: 1,
    alertDaysWithoutTraining: 4,
    alertDropPct: 50,
    chatPollSec: 20,
    panelPollSec: 90,
    mediaLinkTtlSec: 3600,
    documentMaxBytes: 10 * 1024 * 1024,
    freeLibraryPrograms: 2,
    freeAiPerMonth: 3,
    freeSeats: 1,
  },
  ai: {
    coachMonthlyQuota: 60,
    usersEnabled: false,
  },
  account: {
    emailVerification: false,
  },
};

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Funde o guardado sobre os valores por omissão: só chaves conhecidas e do mesmo tipo entram. */
export function mergeConfig(stored: unknown, base: AppConfig = DEFAULT_CONFIG): AppConfig {
  const walk = (b: Plain, s: unknown): Plain => {
    const out: Plain = {};
    for (const [k, v] of Object.entries(b)) {
      const sv = isPlain(s) ? s[k] : undefined;
      if (isPlain(v)) out[k] = walk(v, sv);
      else if (sv !== undefined && typeof sv === typeof v && (typeof sv !== 'number' || (Number.isFinite(sv) && sv >= 0))) out[k] = sv;
      else out[k] = v;
    }
    return out;
  };
  return walk(base as unknown as Plain, stored) as unknown as AppConfig;
}
