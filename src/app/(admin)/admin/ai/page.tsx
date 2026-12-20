import { db } from '@/lib/db';
import { GEMINI_MODEL, hasAi } from '@/lib/ai/gemini';
import { PROGRAM_LIMIT_DAY, PROGRAM_LIMIT_MONTH } from '@/lib/ai/server';
import { GlassCard } from '@/components/ui/GlassCard';
import { AiModelTest } from '@/components/admin/AiModelTest';
import { getConfig } from '@/lib/config/server';

/** IA: estado, custo deste mês e dos últimos 30 dias, por tipo e por pessoa (só email e totais; nunca o conteúdo). */
const usd = (micro: number) => `US$ ${(micro / 1_000_000).toFixed(micro < 10_000 ? 4 : 2)}`;

export default async function AdminAiPage() {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const since30 = new Date(now.getTime() - 30 * 24 * 3600_000);
  const [month, byKind, byUser, failed] = await Promise.all([
    db.aiRequest.aggregate({
      where: { createdAt: { gte: monthStart } },
      _sum: { costMicroUsd: true, inputTokens: true, outputTokens: true },
      _count: { _all: true },
    }),
    db.aiRequest.groupBy({ by: ['kind'], where: { createdAt: { gte: since30 } }, _sum: { costMicroUsd: true }, _count: { _all: true } }),
    db.aiRequest.groupBy({
      by: ['userId'],
      where: { createdAt: { gte: since30 } },
      _sum: { costMicroUsd: true },
      _count: { _all: true },
      orderBy: { _sum: { costMicroUsd: 'desc' } },
      take: 50,
    }),
    db.aiRequest.count({ where: { createdAt: { gte: since30 }, status: 'FAILED' } }),
  ]);
  const lastFailed = await db.aiRequest.findMany({
    where: { status: 'FAILED' },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { id: true, kind: true, error: true, createdAt: true },
  });
  // Módulo Coach: quota mensal por coach (as retrospetivas vêm do resumo semanal e não contam à parte).
  const [byCoach, cfg] = await Promise.all([
    db.aiRequest.groupBy({
      by: ['coachId'],
      where: { coachId: { not: null }, createdAt: { gte: monthStart }, status: { not: 'FAILED' }, kind: { not: 'COACH_RETRO' } },
      _sum: { costMicroUsd: true },
      _count: { _all: true },
      orderBy: { _count: { coachId: 'desc' } },
      take: 50,
    }),
    getConfig(),
  ]);
  const users = await db.user.findMany({ where: { id: { in: [...byUser.map((u) => u.userId), ...byCoach.map((c) => c.coachId!)] } }, select: { id: true, email: true } });
  const email = new Map(users.map((u) => [u.id, u.email]));
  const kindLabel = {
    PROGRAM: 'Programas',
    INSIGHT: 'Retrospectivas',
    COACH_PROGRAM: 'Coach: rascunhos de programa',
    COACH_WEEKLY: 'Coach: resumos semanais',
    COACH_RETRO: 'Coach: retrospectivas (aprovação)',
    COACH_MONTHLY: 'Coach: relatórios mensais',
    COACH_STUDENT_WEEKLY: 'Coach: relatórios semanais por aluno',
  COACH_COMMENT: 'Coach: comentários de treino',
  } as const;
  const n = (v: number | null) => (v ?? 0).toLocaleString('pt-PT');

  return (
    <>
      <h1 className="mg-admin__title">IA</h1>
      <GlassCard title="Estado">
        <p className="mg-admin__note">Chave do Gemini: {hasAi() ? 'configurada ✓' : 'em falta (GEMINI_API_KEY)'}</p>
        <p className="mg-admin__note">Modelo: {GEMINI_MODEL}. Recurso «ai» em Funcionalidades (por defeito só Premium).</p>
        <p className="mg-admin__note">
          Limites por pessoa: {PROGRAM_LIMIT_DAY} programas por dia, {PROGRAM_LIMIT_MONTH} por mês; uma retrospectiva por semana.
        </p>
      </GlassCard>
      <GlassCard title="Testar um modelo">
        <p className="mg-admin__note">
          Um pedido pequeno, sem dados de ninguém. Para mudar o modelo da app: na Vercel, variável GEMINI_MODEL com o nome do modelo, e
          Redeploy.
        </p>
        <AiModelTest current={GEMINI_MODEL} />
      </GlassCard>
      <GlassCard title="Este mês">
        <p className="mg-admin__note">
          {month._count._all} pedidos · {usd(month._sum.costMicroUsd ?? 0)} · {n(month._sum.inputTokens)} tokens de entrada ·{' '}
          {n(month._sum.outputTokens)} de saída
        </p>
      </GlassCard>
      <GlassCard title="Últimos 30 dias">
        <table className="mg-admin-table">
          <thead>
            <tr>
              <th>Tipo</th>
              <th className="mg-admin-table__num">Pedidos</th>
              <th className="mg-admin-table__num">Custo</th>
            </tr>
          </thead>
          <tbody>
            {byKind.map((k) => (
              <tr key={k.kind}>
                <td>{kindLabel[k.kind]}</td>
                <td className="mg-admin-table__num">{k._count._all}</td>
                <td className="mg-admin-table__num">{usd(k._sum.costMicroUsd ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mg-admin__note">Falhados: {failed}</p>
      </GlassCard>
      {lastFailed.length > 0 && (
        <GlassCard title="Últimas falhas (motivo técnico)">
          <table className="mg-admin-table">
            <tbody>
              {lastFailed.map((f) => (
                <tr key={f.id}>
                  <td>{f.createdAt.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })}</td>
                  <td>{kindLabel[f.kind]}</td>
                  <td>{f.error ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mg-admin__note">«Inngest não configurado» = o deploy não tem a INNGEST_EVENT_KEY (falta Redeploy?); «Inngest recusou o evento» = chave errada ou de outra conta/ambiente; «sem resposta do job» = o evento chegou mas o Inngest não chega à app (protecção de deploy ou app por sincronizar).</p>
        </GlassCard>
      )}
      <GlassCard title="Coaches: quota da IA (este mês)">
        <p className="mg-admin__note">Quota por coach: {cfg.ai.coachMonthlyQuota} pedidos/mês (Funcionalidades › Configuração, «ai.coachMonthlyQuota»).</p>
        {byCoach.length ? (
          <table className="mg-admin-table">
            <thead>
              <tr>
                <th>Coach</th>
                <th className="mg-admin-table__num">Usado</th>
                <th className="mg-admin-table__num">Custo</th>
              </tr>
            </thead>
            <tbody>
              {byCoach.map((c) => (
                <tr key={c.coachId}>
                  <td>{email.get(c.coachId!) ?? c.coachId}</td>
                  <td className="mg-admin-table__num">
                    {c._count._all} / {cfg.ai.coachMonthlyQuota}
                  </td>
                  <td className="mg-admin-table__num">{usd(c._sum.costMicroUsd ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mg-admin__note">Nenhum coach usou a IA este mês.</p>
        )}
      </GlassCard>
      <GlassCard title="Por pessoa (30 dias)">
        <table className="mg-admin-table">
          <thead>
            <tr>
              <th>Pessoa</th>
              <th className="mg-admin-table__num">Pedidos</th>
              <th className="mg-admin-table__num">Custo</th>
            </tr>
          </thead>
          <tbody>
            {byUser.map((u) => (
              <tr key={u.userId}>
                <td>{email.get(u.userId) ?? u.userId}</td>
                <td className="mg-admin-table__num">{u._count._all}</td>
                <td className="mg-admin-table__num">{usd(u._sum.costMicroUsd ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GlassCard>
    </>
  );
}
