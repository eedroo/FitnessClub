import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { BadgeCheck, ChevronDown, ChevronRight } from 'lucide-react';
import { db } from '@/lib/db';
import { getCoachContext } from '@/lib/coach/server';
import { anamnesisState } from '@/lib/coach/anamnesis';
import { unreadByLink } from '@/lib/coach/chat';
import { pendingWeekPlan } from '@/lib/coach/week-plan-server';
import { Avatar } from '@/components/social/Avatar';

/**
 * No Eu: «Área do coach» para quem é coach (com o módulo visível) e «O meu coach» (retrátil) para quem tem vínculo
 * ativo, com mensagens, dúvidas e o perfil do coach (onde fica «Terminar ligação», de forma discreta). Com o módulo visível e sem coach, o atalho «Tenho um código».
 */
export async function CoachEntry({ userId }: { userId: string }) {
  const ctx = await getCoachContext(userId);
  // Conversas de vínculos já terminados (arquivo só de leitura), como aluno.
  const archives = await db.coachLink.findMany({
    where: { studentId: userId, status: 'ENDED', consentAt: { not: null }, messages: { some: {} } },
    orderBy: { endedAt: 'desc' },
    take: 5,
    select: { id: true, coach: { select: { name: true, socialProfile: { select: { displayName: true } } } } },
  });
  if (!ctx.visible && !ctx.studentLink && !archives.length) return null;
  const t = await getTranslations('coach.entry');
  // R34: o último relatório do coach por ler (depois de aberto fica em «Os meus relatórios»).
  const [report, unseenReports] = ctx.studentLink
    ? await Promise.all([
        db.coachReport.findFirst({ where: { studentId: userId, seenAt: null }, orderBy: { sentAt: 'desc' }, select: { id: true, kind: true, text: true } }),
        db.coachReport.count({ where: { studentId: userId, seenAt: null } }),
      ])
    : [null, 0];
  const unread = ctx.studentLink ? (await unreadByLink(userId, [ctx.studentLink.id])).get(ctx.studentLink.id) ?? 0 : 0;
  // Fecho semanal: o coach perguntou os dias da próxima semana e ainda não respondeu.
  const weekPlan = ctx.studentLink ? await pendingWeekPlan(userId) : null;
  // Formulários do coach por responder.
  const forms = ctx.studentLink ? await db.coachFormResponse.findMany({ where: { linkId: ctx.studentLink.id, answeredAt: null }, orderBy: { sentAt: 'desc' }, take: 5, select: { id: true, name: true } }) : [];
  // O coach pediu uma foto de acompanhamento.
  const photoAsked = ctx.studentLink ? !!(await db.coachLink.findUnique({ where: { id: ctx.studentLink.id }, select: { photoRequestedAt: true } }))?.photoRequestedAt : false;
  const coach = ctx.studentLink
    ? await db.user.findUnique({
        where: { id: ctx.studentLink.coachId },
        select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } }, coachProfile: { select: { status: true } } },
      })
    : null;
  const coachName = coach?.socialProfile?.displayName || coach?.name || '—';
  const anamnesis = ctx.studentLink
    ? anamnesisState(await db.coachAnamnesis.findUnique({ where: { userId }, select: { completedAt: true, updateRequestedAt: true } }))
    : 'done';
  return (
    <div className="mg-coach-entry">
      {ctx.profile && ctx.visible && (
        <Link href="/coach" className="mg-coach-entry__row">
          <span className="mg-coach-entry__title">{t('area')}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      {/* R48: o próprio coach vê o seu Sobre como a comunidade o vê (o /u/ dele volta ao Eu), com «Editar bio e fotos». */}
      {ctx.profile && ctx.visible && (
        <Link href={`/coaches/${userId}`} className="mg-coach-entry__row">
          <span className="mg-coach-entry__title">{t('coachProfileSelf')}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      {ctx.studentLink && coach && (
        // Retrátil: fechado mostra o coach e um sinal de que abre (seta e mensagens novas); aberto, os atalhos.
        <details className="mg-coach-entry__mine">
          <summary className="mg-coach-entry__summary">
            <Avatar name={coachName} url={coach.socialProfile?.avatarUrl ?? null} size={44} />
            <span className="mg-coach-entry__who">
              <span className="mg-coach-entry__label">{t('myCoach')}</span>
              <span className="mg-coach-entry__title">
                {coachName}{' '}
                {coach.coachProfile?.status === 'VERIFIED' && (
                  // Dentro do resumo retrátil, o visto é só o ícone (tocar abre/fecha o cartão); a folha fica no perfil do coach.
                  <BadgeCheck size={18} className="mg-verified__inline" role="img" aria-label={t('verified')} />
                )}
              </span>
            </span>
            {unread > 0 && (
              <span className="mg-coach-entry__count" aria-label={t('messagesUnread', { name: coachName, n: unread })}>
                {unread}
              </span>
            )}
            <ChevronDown size={18} className="mg-coach-entry__chevron" aria-hidden="true" />
          </summary>
          <div className="mg-coach-entry__links">
            <Link href={`/chat/${ctx.studentLink.id}`} className="mg-coach-entry__link">
              <span>{unread ? t('messagesUnread', { name: coachName, n: unread }) : t('messages', { name: coachName })}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/coach-reports" className="mg-coach-entry__link">
              <span>{unseenReports ? t('reportsUnread', { n: unseenReports }) : t('reports')}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/tickets" className="mg-coach-entry__link">
              <span>{t('tickets')}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
            <Link href={`/coaches/${ctx.studentLink.coachId}`} className="mg-coach-entry__link">
              <span>{t('profile')}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
            {/* R48: as conversas antigas ficam na mesma lista. */}
            {archives.map((a) => (
              <Link key={a.id} href={`/chat/${a.id}`} className="mg-coach-entry__link">
                <span>{t('archive', { name: a.coach.socialProfile?.displayName || a.coach.name || '—' })}</span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </details>
      )}
      {report && (
        // Abre o relatório (mensagem e, no semanal, as séries por músculo dessa semana).
        <Link href={`/coach-reports/${report.id}`} className="mg-coach-comments__item mg-coach-entry__report">
          <span className="mg-coach-comments__who">{t(report.kind === 'WEEKLY' ? 'retro' : 'monthly', { name: coachName })}</span>
          <p className="mg-coach-comments__text">{report.text}</p>
          <span className="mg-coach-entry__more">{t(report.kind === 'WEEKLY' ? 'openReport' : 'openMonthly')}</span>
        </Link>
      )}
      {forms.map((f) => (
        <Link key={f.id} href={`/forms/${f.id}`} className="mg-coach-entry__row mg-coach-entry__row--todo">
          <span className="mg-coach-entry__title">{t('form', { name: coachName, form: f.name })}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ))}
      {photoAsked && (
        <Link href="/weight?new=1" className="mg-coach-entry__row mg-coach-entry__row--todo">
          <span className="mg-coach-entry__title">{t('photoAsked', { name: coachName })}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      {weekPlan && (
        <Link href="/coach-plan" className="mg-coach-entry__row mg-coach-entry__row--todo">
          <span className="mg-coach-entry__title">{t('weekPlan', { name: coachName })}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      {/* Sem coach ativo, as conversas antigas continuam aqui, como antes. */}
      {!(ctx.studentLink && coach) && archives.map((a) => (
        <Link key={a.id} href={`/chat/${a.id}`} className="mg-coach-entry__row">
          <span className="mg-coach-entry__title">{t('archive', { name: a.coach.socialProfile?.displayName || a.coach.name || '—' })}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ))}
      {ctx.studentLink && anamnesis !== 'done' && (
        <Link href="/anamnesis" className="mg-coach-entry__row mg-coach-entry__row--todo">
          <span className="mg-coach-entry__title">{anamnesis === 'requested' ? t('anamnesisUpdate', { name: coachName }) : t('anamnesis', { name: coachName })}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      {!ctx.studentLink && !ctx.profile && ctx.visible && (
        <Link href="/c" className="mg-coach-entry__row">
          <span className="mg-coach-entry__title">{t('haveCode')}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
