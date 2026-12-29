import { notFound } from 'next/navigation';
import { Bell, BadgeCheck, Ellipsis, FileText, History, Languages, ShieldAlert, Sparkles, ToggleRight, Wand2 } from 'lucide-react';
import { db } from '@/lib/db';
import { getEntitlements } from '@/lib/entitlements/server';
import { FEATURE_KEYS } from '@/lib/entitlements/features';
import { AdminTable } from '@/components/admin/AdminTable';
import { planLabel } from '@/components/admin/UserTable';
import { UserPlanForm } from '@/components/admin/UserPlanForm';
import { FeatureOverrideRow } from '@/components/admin/FeatureOverrideRow';
import { AiUserActions, ResetTodayButton } from '@/components/admin/AiUserActions';
import { AdminDeleteUser } from '@/components/admin/AdminDeleteUser';
import { AdminSheetButton, AdminSheetRow } from '@/components/admin/AdminSheet';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsRow';
import { AdminLiftSuspension } from '@/components/admin/AdminLiftSuspension';
import { isSuspended } from '@/lib/moderation/rules';
import { Avatar } from '@/components/social/Avatar';
import { requireAdmin } from '@/lib/admin';
import { trainingStats } from '@/lib/admin/server';
import { agoLabel } from '@/lib/admin/home';
import { getAiAccess, programQuota, PROGRAM_LIMIT_DAY, PROGRAM_LIMIT_MONTH } from '@/lib/ai/server';

const date = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '–');
const short = (d: Date) => d.toLocaleDateString('pt-PT', { timeZone: 'Europe/Lisbon', day: 'numeric', month: 'short', year: 'numeric' });
const LANG = { PT_PT: 'PT', PT_BR: 'BR', EN: 'EN' } as const;
const ICON = { size: 18, strokeWidth: 1.75 } as const;

/**
 * R83 — Ficha de uma pessoa: o essencial à vista (treinos e dias ativos, só contagens; plano, coach, língua e
 * notificações) e cada função de antes numa folha: dados da conta, plano (origem e fim), exceções por funcionalidade,
 * IA (estado, tentativas, repor e gerar de novo). No «…»: repor o dia para testes e apagar a conta (com o email).
 * Nunca mostra peso, treinos em detalhe nem mensagens.
 */
export default async function AdminUserPage({ params }: { params: { id: string } }) {
  const user = await db.user.findUnique({
    where: { id: params.id },
    select: {
      id: true, email: true, name: true, createdAt: true, lastActiveAt: true, plan: true, planSource: true, planSince: true,
      planExpiresAt: true, onboardedAt: true, locale: true, aiConsentAt: true, aiQuotaResetAt: true,
      communitySuspendedAt: true, communitySuspendedUntil: true, communitySuspendReason: true,
      featureOverrides: { select: { key: true, enabled: true } },
      socialProfile: { select: { handle: true, displayName: true, avatarUrl: true } },
      _count: { select: { activeDays: true, pushSubscriptions: true } },
    },
  });
  if (!user) notFound();
  const now = new Date();
  const [ent, access, quota, requests, stats, admin] = await Promise.all([
    getEntitlements(user.id),
    getAiAccess(user.id),
    programQuota(user.id),
    db.aiRequest.findMany({
      where: { userId: user.id, kind: 'PROGRAM' },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: { id: true, status: true, error: true, createdAt: true },
    }),
    trainingStats([user.id]),
    requireAdmin(),
  ]);
  // Só contagens (sem nomes nem conteúdo): para perceber, por exemplo, se a conta que se ligou a um coach é nova.
  const [ownPrograms, coachPrograms, archivedPrograms, sessions, link, measures, logged] = await Promise.all([
    db.fitnessProgram.count({ where: { userId: user.id, archivedAt: null, library: false, coachLinkId: null } }),
    db.fitnessProgram.count({ where: { userId: user.id, archivedAt: null, library: false, coachLinkId: { not: null }, coachDraft: false } }),
    db.fitnessProgram.count({ where: { userId: user.id, archivedAt: { not: null }, library: false } }),
    db.fitnessSession.count({ where: { userId: user.id } }),
    db.coachLink.findFirst({
      where: { studentId: user.id, status: 'ACTIVE' },
      select: { acceptedAt: true, coach: { select: { email: true, name: true, socialProfile: { select: { displayName: true } } } } },
    }),
    // R85: medidas da comunidade com esta pessoa e quantas linhas tem no histórico do admin.
    db.moderationAction.count({ where: { userId: user.id, kind: { notIn: ['DISMISS', 'UNSUSPEND'] } } }),
    db.adminAction.count({ where: { targetUserId: user.id } }),
  ]);
  const suspended = isSuspended(user, now);
  const statusLabel = { PENDING: 'A gerar', DONE: 'Pronto (por guardar)', APPLIED: 'Guardado', DISCARDED: 'Descartado', FAILED: 'Falhou' } as const;
  const overrides = new Map(user.featureOverrides.map((o) => [o.key, o.enabled]));
  const name = user.socialProfile?.displayName || user.name;
  const st = stats.get(user.id) ?? { workouts: 0, last: null };
  const coachName = link ? link.coach.socialProfile?.displayName || link.coach.name : null;
  const plan = link && ent.plan !== 'FREE' && user.plan === 'FREE' ? 'Pelo coach' : planLabel(user);
  const exceptions = user.featureOverrides.length;

  return (
    <div className="mg-admin-ficha">
      <BodyHeader
        title={name}
        backHref="/admin/users"
        backLabel="Pessoas"
        actions={
          <AdminSheetButton icon={<Ellipsis {...ICON} />} label="Mais ações" title="Mais ações">
            <section className="mg-admin-sheet__section">
              <h3 className="mg-admin-sheet__title">Repor o dia de teste</h3>
              <p className="mg-admin__note">Apaga os treinos de hoje (no fuso da pessoa) e os lembretes do coach de hoje, para voltar a testar o lembrete e o dia do zero.</p>
              <ResetTodayButton userId={user.id} />
            </section>
            {/* Apagar: nunca a própria conta do admin (essa apaga-se nas Definições). */}
            {user.id !== admin.userId && (
              <section className="mg-admin-sheet__section">
                <h3 className="mg-admin-sheet__title">Apagar a conta</h3>
                <p className="mg-admin__note">
                  Remove a conta de vez, com treinos, programas, publicações e fotos; os vínculos de coach terminam. O email fica livre para criar uma conta nova.
                </p>
                <AdminDeleteUser userId={user.id} email={user.email} />
              </section>
            )}
          </AdminSheetButton>
        }
      />
      <div className="mg-admin-who">
        <Avatar name={name} url={user.socialProfile?.avatarUrl ?? null} size={64} />
        <div className="mg-admin-who__text">
          <p className="mg-admin-who__name" aria-hidden="true">
            {name}
          </p>
          <p className="mg-admin-who__meta">{[user.socialProfile ? `@${user.socialProfile.handle}` : null, user.email].filter(Boolean).join(', ')}</p>
        </div>
      </div>

      <div className="mg-admin-week__tiles">
        <div className="mg-admin-tile">
          <span className="mg-admin-tile__label">Treinos</span>
          <span className="mg-admin-tile__value mg-num">{st.workouts}</span>
          <span className="mg-admin-tile__foot">{st.last ? `Último: ${agoLabel(st.last, now).toLowerCase()}` : 'Ainda nenhum'}</span>
        </div>
        <div className="mg-admin-tile">
          <span className="mg-admin-tile__label">Dias ativos</span>
          <span className="mg-admin-tile__value mg-num">{user._count.activeDays}</span>
          <span className="mg-admin-tile__foot">Desde {short(user.createdAt)}</span>
        </div>
      </div>

      <SettingsGroup id="admin-account" title="Conta">
        <AdminSheetRow icon={<Sparkles {...ICON} />} label="Plano" value={plan} title="Plano">
          {link && <p className="mg-admin__note">Tem coach ({coachName}): o Premium vem do vínculo enquanto estiver ativo.</p>}
          <UserPlanForm
            userId={user.id}
            plan={user.plan}
            source={user.planSource === 'GIFT' ? 'GIFT' : 'MANUAL'}
            expiresAt={user.planExpiresAt ? date(user.planExpiresAt) : null}
          />
        </AdminSheetRow>
        <AdminSheetRow icon={<BadgeCheck {...ICON} />} label="Coach" value={coachName ?? '—'} title="Coach">
          <p className="mg-admin__note">{link ? `${coachName} · ${link.coach.email} · desde ${date(link.acceptedAt)}` : 'Sem coach.'}</p>
        </AdminSheetRow>
        <div className="mg-set-row mg-set-row--static">
          <span className="mg-set-row__icon" aria-hidden="true">
            <Languages {...ICON} />
          </span>
          <span className="mg-set-row__text">
            <span className="mg-set-row__label">Língua</span>
          </span>
          <span className="mg-set-row__value">{LANG[user.locale]}</span>
        </div>
        <div className="mg-set-row mg-set-row--static">
          <span className="mg-set-row__icon" aria-hidden="true">
            <Bell {...ICON} />
          </span>
          <span className="mg-set-row__text">
            <span className="mg-set-row__label">Notificações</span>
          </span>
          <span className="mg-set-row__value">{user._count.pushSubscriptions ? `Ligadas (${user._count.pushSubscriptions})` : 'Desligadas'}</span>
        </div>
        <AdminSheetRow icon={<FileText {...ICON} />} label="Dados da conta" title="Dados da conta">
          <AdminTable
            caption="Dados da conta"
            columns={[
              { key: 'k', label: 'Campo' },
              { key: 'v', label: 'Valor' },
            ]}
            rows={[
              { k: 'Nome', v: user.name },
              { k: 'Língua', v: user.locale },
              { k: 'Criado', v: date(user.createdAt) },
              { k: 'Última atividade', v: date(user.lastActiveAt) },
              { k: 'Dias com atividade', v: user._count.activeDays },
              { k: 'Plano', v: planLabel(user) },
              { k: 'Premium desde', v: date(user.planSince) },
              { k: 'Boas-vindas', v: user.onboardedAt ? date(user.onboardedAt) : 'Não' },
              { k: 'Programas', v: `${ownPrograms} dela(e) · ${coachPrograms} de coach · ${archivedPrograms} arquivados` },
              { k: 'Treinos registados', v: sessions },
              { k: 'Coach', v: link ? `${link.coach.email} desde ${date(link.acceptedAt)}` : '—' },
            ]}
          />
        </AdminSheetRow>
      </SettingsGroup>

      <SettingsGroup id="admin-adjust" title="Ajustes">
        <AdminSheetRow
          icon={<ToggleRight {...ICON} />}
          label="Funcionalidades"
          value={exceptions ? `${exceptions} ${exceptions === 1 ? 'exceção' : 'exceções'}` : 'Nenhuma'}
          title="Funcionalidades"
        >
          <p className="mg-admin__note">Uma exceção só vale para esta pessoa, por cima do que está em Mais › Funcionalidades.</p>
          {FEATURE_KEYS.map((key) => (
            <FeatureOverrideRow key={key} userId={user.id} featureKey={key} override={overrides.get(key) ?? null} effective={ent.features[key]} />
          ))}
        </AdminSheetRow>
        <AdminSheetRow icon={<Wand2 {...ICON} />} label="IA" value={requests.length ? `${requests.length} ${requests.length === 1 ? 'pedido' : 'pedidos'}` : 'Sem pedidos'} title="IA (programas)">
          <p className="mg-admin__note">
            Acesso: {access.feature ? 'sim' : 'não (precisa de Premium)'} · Consentimento: {user.aiConsentAt ? date(user.aiConsentAt) : 'ainda não deu'} · Chave:{' '}
            {access.configured ? 'ok' : 'em falta'}
          </p>
          <p className="mg-admin__note">
            Tentativas: {quota.day} hoje (máx. {PROGRAM_LIMIT_DAY}), {quota.month} em 30 dias (máx. {PROGRAM_LIMIT_MONTH}) · {quota.allowed ? 'pode pedir' : 'no limite'}
            {user.aiQuotaResetAt ? ` · repostas a ${date(user.aiQuotaResetAt)}` : ''}. Pedidos que falham não contam.
          </p>
          {requests.length > 0 && (
            <table className="mg-admin-table">
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>{r.createdAt.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })}</td>
                    <td>{statusLabel[r.status]}</td>
                    <td>{r.error ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mg-admin__note">«Gerar de novo» repete o último pedido dela com as mesmas respostas, fora do limite. «Repor tentativas» volta a pôr o limite a zero.</p>
          <AiUserActions userId={user.id} />
        </AdminSheetRow>
      </SettingsGroup>

      <SettingsGroup id="admin-community" title="Comunidade e histórico">
        <AdminSheetRow
          icon={<ShieldAlert {...ICON} />}
          label="Comunidade"
          value={suspended ? (user.communitySuspendedUntil ? `Suspensa até ${short(user.communitySuspendedUntil)}` : 'Suspensa sem fim') : measures ? `${measures} ${measures === 1 ? 'medida' : 'medidas'}` : 'Sem medidas'}
          title="Comunidade"
        >
          <p className="mg-admin__note">
            {suspended
              ? `Suspensa da comunidade ${user.communitySuspendedUntil ? `até ${short(user.communitySuspendedUntil)}` : 'sem fim'} (desde ${short(user.communitySuspendedAt!)}). Continua a treinar, a ver o histórico e a falar com o coach.`
              : 'Sem suspensão em curso.'}{' '}
            {measures ? `Medidas anteriores: ${measures}.` : ''}
          </p>
          {suspended && <AdminLiftSuspension userId={user.id} />}
        </AdminSheetRow>
        <SettingsRow href={`/admin/history?user=${user.id}`} icon={History} label="Histórico do admin" value={logged || undefined} />
      </SettingsGroup>

      <p className="mg-admin-privacy">Sem peso, treinos em detalhe nem mensagens: são privados.</p>
    </div>
  );
}
