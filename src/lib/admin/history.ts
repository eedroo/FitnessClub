/**
 * R85 — Histórico do admin (puro): nomes das ações, o que nunca se guarda e como se lê uma linha. Área interna, pt-PT.
 */

export const HISTORY_KEEP_DAYS = 365; // 12 meses

export const ACTION_LABEL: Record<string, string> = {
  'plan.set': 'Plano alterado',
  'premium.dismiss': 'Pedido de Premium recusado',
  'feature.override': 'Exceção de funcionalidade',
  'feature.rollout': 'Quem vê uma funcionalidade',
  'ai.test': 'Teste de um modelo de IA',
  'ai.user': 'IA de uma pessoa',
  'report.hide': 'Conteúdo escondido',
  'report.show': 'Conteúdo mostrado outra vez',
  'report.warn': 'Escondido e pessoa avisada',
  'report.suspend': 'Suspensão da comunidade',
  'report.unsuspend': 'Suspensão levantada',
  'report.contact': 'Contacto com cuidado',
  'report.dismiss': 'Denúncia fechada sem medida',
  'broadcast.ranking': 'Aviso do ranking enviado',
  'broadcast.app-back': 'Aviso «A app voltou» enviado',
  'broadcast.new-look': 'Anúncio da cara nova enviado',
  'broadcast.test': 'Teste de um aviso',
  'broadcast.send': 'Aviso enviado',
  'broadcast.schedule': 'Aviso marcado',
  'broadcast.cancel': 'Aviso cancelado',
  'password.link': 'Link de recuperação criado',
  'password.push': 'Link de recuperação enviado por push',
  'password.dismiss': 'Pedido de palavra-passe ignorado',
  'password.mode': 'Modo de recuperação',
  'email.test': 'Email de teste',
  'ranking.catchup': 'Semanas do ranking fechadas',
  'coach-invite.create': 'Convite de coach criado',
  'coach-invite.revoke': 'Convite de coach revogado',
  'coach.review': 'Verificação de coach',
  'coach.seats': 'Vagas do coach',
  'coach.beta': 'Coach beta',
  'coach.paid': 'Plano pago do coach',
  'coach.pro': 'Plano avançado do coach',
  'coach.plan-request': 'Pedido de plano de coach',
  'coach.add': 'Coach acrescentado pelo email',
  'user.delete': 'Conta apagada',
  'today.reset': 'Dia de teste reposto',
  'config.save': 'Configuração guardada',
  'bots.action': 'Bots',
  'autotrain.action': 'Contas de teste',
  'idea.status': 'Estado de uma ideia',
};

export const actionLabel = (action: string) => ACTION_LABEL[action] ?? action;

/** Chaves que nunca entram no histórico: palavras-passe, links e tokens, contactos, emails e textos privados. */
const PRIVATE_KEY = /pass|token|url|link|contact|email|text|message|body|bio|note|secret|key$/i;

/** Copia só valores simples e tira o que é privado (recursivo, até 2 níveis). */
export function sanitize(value: unknown, depth = 0): unknown {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.length > 120 ? `${value.slice(0, 117)}…` : value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return depth > 1 ? undefined : value.slice(0, 20).map((v) => sanitize(v, depth + 1));
  if (typeof value === 'object' && depth <= 1) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (PRIVATE_KEY.test(k)) continue;
      const s = sanitize(v, depth + 1);
      if (s !== undefined) out[k] = s;
    }
    return out;
  }
  return undefined;
}

/** Códigos guardados → palavras (só para ler; o registo fica com o código). */
const VALUE_LABEL: Record<string, string> = {
  POST: 'publicação', COMMENT: 'comentário', USER: 'perfil', COACH_MESSAGE: 'mensagem do coach',
  spam: 'spam', harassment: 'assédio', hate: 'ódio', nudity: 'nudez', violence: 'violência', misinformation: 'desinformação', self_harm: 'auto-lesão', other: 'outra',
  ALL: 'todos', ATHLETES: 'só atletas', COACHES: 'só coaches', STOPPED: 'paradas há 14 dias',
  FREE: 'Grátis', PREMIUM: 'Premium', NEW: 'novo', PLANNED: 'planeado', DONE: 'feito', DECLINED: 'recusado',
};
const KEY_LABEL: Record<string, string> = { ate: 'até', publico: 'público', pagina: 'página', decisao: 'decisão', regra: 'regra', alvo: 'alvo', avisada: 'avisada' };
const keyName = (k: string) => KEY_LABEL[k] ?? k;

const show = (v: unknown): string => {
  if (v == null) return '—';
  if (typeof v === 'boolean') return v ? 'sim' : 'não';
  if (typeof v === 'object') return Object.entries(v as Record<string, unknown>).map(([k, x]) => `${keyName(k)}: ${show(x)}`).join(', ');
  return typeof v === 'string' ? (VALUE_LABEL[v] ?? v) : String(v);
};

/** «plano: FREE → PREMIUM» por cada chave que mudou; sem antes, só o depois. */
export function changeLine(before: unknown, after: unknown): string {
  const b = (before && typeof before === 'object' ? before : {}) as Record<string, unknown>;
  const a = (after && typeof after === 'object' ? after : {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  const parts = keys
    .filter((k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]))
    .map((k) => (k in b && b[k] != null ? `${keyName(k)}: ${show(b[k])} → ${show(a[k])}` : `${keyName(k)}: ${show(a[k])}`));
  return parts.join(' · ');
}
