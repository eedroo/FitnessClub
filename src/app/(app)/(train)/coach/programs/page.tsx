import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachStudents } from '@/lib/coach/area';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachTabs } from '@/components/coach/CoachTabs';
import { Avatar } from '@/components/social/Avatar';
import { CoachLibrary } from '@/components/coach/CoachLibrary';
import { getConfig } from '@/lib/config/server';
import { coachLimits } from '@/lib/entitlements/limits';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.nav');
  return { title: t('programs') };
}

/**
 * Área do coach › Programas: rascunhos por enviar, pedidos à IA em curso, alunos que pediram programa e ainda não têm
 * nenhum, e os últimos enviados — tudo sem entrar na ficha de cada aluno.
 */
export default async function CoachProgramsPage() {
  const { userId } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, tn, rows, library, cfg] = await Promise.all([
    getTranslations('coach.programsPage'),
    getTranslations('fitness.nav'),
    coachStudents(userId),
    db.fitnessProgram.findMany({
      where: { userId, library: true, archivedAt: null },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, level: true, _count: { select: { workouts: { where: { archivedAt: null } } } } },
    }),
    getConfig(),
  ]);
  const limits = coachLimits(ctx.profile.paid, cfg);
  const linkIds = rows.map((r) => r.linkId);
  const byLink = new Map(rows.map((r) => [r.linkId, r]));
  const byStudent = new Map(rows.map((r) => [r.studentId, r]));
  const select = { id: true, name: true, coachLinkId: true, sentAt: true, _count: { select: { workouts: { where: { archivedAt: null } } } } } as const;
  const [drafts, sent, pending, goals] = linkIds.length
    ? await Promise.all([
        db.fitnessProgram.findMany({ where: { coachLinkId: { in: linkIds }, coachDraft: true, archivedAt: null }, orderBy: { createdAt: 'desc' }, select }),
        db.fitnessProgram.findMany({ where: { coachLinkId: { in: linkIds }, coachDraft: false, archivedAt: null }, orderBy: [{ sentAt: 'desc' }, { createdAt: 'desc' }], take: 10, select }),
        db.aiRequest.findMany({ where: { coachId: userId, kind: 'COACH_PROGRAM', status: 'PENDING' }, orderBy: { createdAt: 'asc' }, select: { id: true, userId: true, retryAt: true } }),
        db.coachLink.findMany({ where: { id: { in: linkIds }, wantsProgram: true }, select: { id: true } }),
      ])
    : [[], [], [], []];
  const withProgram = new Set([...drafts, ...sent].map((p) => p.coachLinkId));
  const pendingStudents = new Set(pending.map((p) => p.userId));
  const waiting = goals.map((g) => byLink.get(g.id)).filter((r) => r && !withProgram.has(r.linkId) && !pendingStudents.has(r.studentId));

  const program = (p: (typeof drafts)[number], draft: boolean) => {
    const r = byLink.get(p.coachLinkId ?? '');
    return (
      <li key={p.id}>
        <Link href={`/programs/${p.id}`} className="mg-workout-row">
          {r && <Avatar name={r.name} url={r.avatarUrl} size={36} />}
          <span className="mg-workout-row__text">
            <span className="mg-workout-row__name">{p.name}</span>
            <span className="mg-workout-row__meta">
              {r?.name ?? '—'} · {t('workouts', { n: p._count.workouts })}
            </span>
          </span>
          <span className={draft ? 'mg-coach-status mg-coach-status--pending' : 'mg-coach-status mg-coach-status--verified'}>{draft ? t('draft') : t('sent')}</span>
        </Link>
      </li>
    );
  };
  const student = (r: (typeof rows)[number], meta: string) => (
    <li key={r.linkId}>
      <Link href={`/coach/students/${r.studentId}`} className="mg-workout-row">
        <Avatar name={r.name} url={r.avatarUrl} size={36} />
        <span className="mg-workout-row__text">
          <span className="mg-workout-row__name">{r.name}</span>
          <span className="mg-workout-row__meta">{meta}</span>
        </span>
      </Link>
    </li>
  );
  const empty = !drafts.length && !sent.length && !pending.length && !waiting.length;
  return (
    <>
      <BodyHeader title={t('title')} backHref={ctx.coachMode ? undefined : '/corpo'} backLabel={tn('body')} />
      <div className="mg-body-shell__main">
        <CoachTabs active="programs" hidden={ctx.coachMode} />
        {empty && <p className="mg-coach-hint">{t('empty')}</p>}
        {drafts.length > 0 && (
          <>
            <h2 className="mg-body-section-title">{t('toSend')}</h2>
            <p className="mg-coach-hint">{t('toSendHint')}</p>
            <ul className="mg-coach-programs__list">{drafts.map((p) => program(p, true))}</ul>
          </>
        )}
        {waiting.length > 0 && (
          <>
            <h2 className="mg-body-section-title">{t('waiting')}</h2>
            <ul className="mg-coach-programs__list">{waiting.map((r) => student(r!, t('waitingMeta')))}</ul>
          </>
        )}
        {pending.length > 0 && (
          <>
            <h2 className="mg-body-section-title">{t('aiPending')}</h2>
            <ul className="mg-coach-programs__list">
              {pending.map((p) => {
                const r = byStudent.get(p.userId);
                // Na fila: a IA está sobrecarregada e o pedido volta a ser tentado sozinho.
                return r ? student(r, t(p.retryAt ? 'aiQueuedMeta' : 'aiPendingMeta')) : null;
              })}
            </ul>
          </>
        )}
        {sent.length > 0 && (
          <>
            <h2 className="mg-body-section-title">{t('recent')}</h2>
            <ul className="mg-coach-programs__list">{sent.map((p) => program(p, false))}</ul>
          </>
        )}
        <Link href="/coach/forms" className="mg-workout-row">
          <span className="mg-workout-row__text">
            <span className="mg-workout-row__name">{t('forms')}</span>
            <span className="mg-workout-row__meta">{t('formsHint')}</span>
          </span>
        </Link>
        <h2 className="mg-body-section-title">{t('library')}</h2>
        <CoachLibrary
          rows={library.map((l) => ({ id: l.id, name: l.name, level: l.level, workouts: l._count.workouts }))}
          students={rows.map((r) => ({ id: r.studentId, name: r.name }))}
          used={library.length}
          max={limits.library}
        />
      </div>
    </>
  );
}
