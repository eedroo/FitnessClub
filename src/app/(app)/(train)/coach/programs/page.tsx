import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronRight, ClipboardList } from 'lucide-react';
import { db } from '@/lib/db';
import { auth } from '@/auth';
import { isAdminEmail } from '@/lib/admin';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachStudents } from '@/lib/coach/area';
import { coachAiAvailable, coachAiQuota } from '@/lib/coach/ai';
import { formsAllowed } from '@/lib/coach/permissions';
import type { FormQuestion } from '@/lib/coach/forms';
import { fromDbDate, type DateISO } from '@/lib/dates';
import { templatesFor } from '@/lib/fitness/templates';
import { canUseTemplate, preparing, programsView, reviewState, sortWithStudents, WITH_STUDENTS_VISIBLE, PROGRAM_VIEWS } from '@/lib/coach/programs-home';
import { BodyHeader } from '@/components/body/BodyHeader';
import { Avatar } from '@/components/social/Avatar';
import { NewProgramSheet } from '@/components/coach/NewProgramSheet';
import { LibraryRows } from '@/components/coach/LibraryRows';
import { NewFormSheet } from '@/components/coach/NewFormSheet';
import { getConfig } from '@/lib/config/server';
import { coachLimits } from '@/lib/entitlements/limits';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.nav');
  return { title: t('programs') };
}

/**
 * R63 — Área do coach › Programas, em três partes (`?view=`): Dos alunos (A preparar e Com os alunos), Modelos (a
 * biblioteca por nível) e Formulários. Número fixo de consultas, seja qual for o número de alunos.
 */
export default async function CoachProgramsPage({ searchParams }: { searchParams: { view?: string; all?: string } }) {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const view = programsView(searchParams.view);
  const [t, tl, ta, rows, libraryRows, cfg] = await Promise.all([
    getTranslations('coach.programsHome'),
    getTranslations('fitness.templates'),
    getTranslations('coach.area'),
    coachStudents(userId),
    db.fitnessProgram.findMany({
      where: { userId, library: true, archivedAt: null },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, level: true, workouts: { where: { archivedAt: null }, select: { _count: { select: { items: true } } } } },
    }),
    getConfig(),
  ]);
  const limits = coachLimits(ctx.profile.paid, cfg);
  const library = libraryRows.map((l) => {
    const counts = { workouts: l.workouts.length, exercises: l.workouts.reduce((s, w) => s + w._count.items, 0) };
    return { id: l.id, name: l.name, level: l.level, ...counts, usable: canUseTemplate(counts) };
  });
  const students = rows.map((r) => ({ id: r.studentId, name: r.name, avatarUrl: r.avatarUrl }));
  const tabs = (
    <nav className="mg-todo-tabs mg-todo-tabs--three" aria-label={t('tabsLabel')} data-tour="coach-programs-tabs">
      {PROGRAM_VIEWS.map((v) => (
        <Link key={v} href={v === 'students' ? '/coach/programs' : `/coach/programs?view=${v}`} replace className={v === view ? 'mg-todo-tabs__tab mg-todo-tabs__tab--on' : 'mg-todo-tabs__tab'} aria-current={v === view ? 'page' : undefined} data-tour={`coach-programs-${v}`}>
          {t(`tabs.${v}`)}
        </Link>
      ))}
    </nav>
  );

  // ── Modelos ─────────────────────────────────────────────────────────────────────────────────────
  if (view === 'library')
    return (
      <>
        <BodyHeader title={t('title')} settings={false} />
        <div className="mg-body-shell__main mg-todo-page">
          {tabs}
          <LibraryRows rows={library} students={students} used={library.length} max={limits.library} />
        </div>
      </>
    );

  // ── Formulários ─────────────────────────────────────────────────────────────────────────────────
  if (view === 'forms') {
    const tf = await getTranslations('coach.forms');
    const allowed = formsAllowed(ctx.profile);
    const forms = allowed
      ? await db.coachForm.findMany({ where: { coachId: userId, archivedAt: null }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, questions: true, _count: { select: { responses: true } } } })
      : [];
    return (
      <>
        <BodyHeader title={t('title')} settings={false} actions={allowed ? <NewFormSheet variant="header" /> : undefined} />
        <div className="mg-body-shell__main mg-todo-page">
          {tabs}
          <p className="mg-coach-hint mg-cprog__intro">{t('formsIntro')}</p>
          {allowed ? (
            <>
              {forms.length ? (
                <section className="mg-todo-group" aria-label={t('tabs.forms')}>
                  <ul className="mg-cprog__list">
                    {forms.map((f) => (
                      <li key={f.id}>
                        <Link href={`/coach/forms/${f.id}`} className="mg-cprog__row mg-cprog__link">
                          <span className="mg-cprog__thumb">
                            <ClipboardList size={20} aria-hidden="true" />
                          </span>
                          <span className="mg-cprog__text">
                            <span className="mg-cprog__name">{f.name}</span>
                            <span className="mg-cprog__meta">{t('formsMeta', { n: (f.questions as FormQuestion[]).length, sent: f._count.responses })}</span>
                          </span>
                          <ChevronRight size={18} aria-hidden="true" className="mg-cprog__chevron" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : (
                <p className="mg-coach-hint mg-todo-page__empty">{tf('empty')}</p>
              )}
              <NewFormSheet variant="block" />
            </>
          ) : (
            <p className="mg-plan-notice">{tf('paidOnly')}</p>
          )}
        </div>
      </>
    );
  }

  // ── Dos alunos ──────────────────────────────────────────────────────────────────────────────────
  // As mesmas regras do «Por tratar» (todo-server): programas deste coach, nos vínculos ativos, por arquivar.
  const linkIds = rows.map((r) => r.linkId);
  const studentIds = rows.map((r) => r.studentId);
  const base = { coachLinkId: { in: linkIds }, userId: { in: studentIds }, authorId: userId, archivedAt: null };
  const select = { id: true, name: true, coachLinkId: true, sentAt: true, reviewAt: true, _count: { select: { workouts: { where: { archivedAt: null } } } } } as const;
  const [drafts, sent, pending, goals, quota, session] = await Promise.all([
    linkIds.length ? db.fitnessProgram.findMany({ where: { ...base, coachDraft: true }, orderBy: { createdAt: 'desc' }, select }) : [],
    linkIds.length ? db.fitnessProgram.findMany({ where: { ...base, coachDraft: false }, select }) : [],
    linkIds.length ? db.aiRequest.findMany({ where: { coachId: userId, userId: { in: studentIds }, kind: 'COACH_PROGRAM', status: 'PENDING' }, orderBy: { createdAt: 'asc' }, select: { userId: true, retryAt: true, createdAt: true } }) : [],
    linkIds.length ? db.coachLink.findMany({ where: { id: { in: linkIds }, wantsProgram: true }, select: { id: true } }) : [],
    coachAiQuota(userId),
    auth(),
  ]);
  const byLink = new Map(rows.map((r) => [r.linkId, r]));
  const byStudent = new Map(rows.map((r) => [r.studentId, r]));
  const prep = preparing({
    wants: goals.map((g) => ({ linkId: g.id, studentId: byLink.get(g.id)!.studentId })),
    drafts: drafts.map((d) => ({ linkId: d.coachLinkId!, studentId: byLink.get(d.coachLinkId!)!.studentId, programId: d.id, name: d.name, workouts: d._count.workouts })),
    sentLinks: sent.map((s) => s.coachLinkId!),
    ai: pending.map((p) => ({ linkId: byStudent.get(p.userId)!.linkId, studentId: p.userId, queued: !!p.retryAt, since: p.createdAt })),
  });
  const withStudents = sortWithStudents(sent.map((s) => ({ ...s, reviewAt: s.reviewAt ? (fromDbDate(s.reviewAt) as DateISO) : null })));
  const shown = searchParams.all === '1' ? withStudents : withStudents.slice(0, WITH_STUDENTS_VISIBLE);
  const first = (name: string) => name.split(' ')[0] || name;
  const dateLabel = (d: DateISO) => new Date(`${d}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const sheet = {
    students,
    ai: { available: coachAiAvailable(), allowed: quota.allowed, limit: quota.limit, busy: pending.map((p) => p.userId) },
    library: library.map((l) => ({ id: l.id, name: l.name, usable: l.usable })),
    builtIns: templatesFor(isAdminEmail(session?.user?.email)).map((tpl) => ({ id: tpl.id, name: tl(`${tpl.id}.name`) })),
  };

  return (
    <>
      <BodyHeader title={t('title')} settings={false} actions={rows.length ? <NewProgramSheet variant="header" {...sheet} /> : undefined} />
      <div className="mg-body-shell__main mg-todo-page">
        {tabs}
        {!rows.length && <p className="mg-coach-hint mg-todo-page__empty">{ta('noStudents')}</p>}
        {prep.length > 0 && (
          <section className="mg-todo-group" aria-labelledby="prep-title">
            <div className="mg-cprog__head">
              <h2 id="prep-title" className="mg-todo-group__title">
                {t('preparing')}
              </h2>
              <span className="mg-todo-group__count">{prep.length}</span>
            </div>
            <ul className="mg-cprog__list">
              {prep.map((p) => {
                const r = byStudent.get(p.studentId)!;
                if (p.kind === 'wants')
                  return (
                    <li key={`w-${p.linkId}`} className="mg-cprog__row">
                      <Link href={`/coach/students/${r.studentId}`} className="mg-cprog__link">
                        <Avatar name={r.name} url={r.avatarUrl} size={40} />
                        <span className="mg-cprog__text">
                          <span className="mg-cprog__name">{t('wants', { name: first(r.name) })}</span>
                          <span className="mg-cprog__meta">{t('wantsMeta')}</span>
                        </span>
                      </Link>
                      <NewProgramSheet variant="row" preset={{ id: r.studentId, name: r.name, avatarUrl: r.avatarUrl }} {...sheet} />
                    </li>
                  );
                if (p.kind === 'draft')
                  return (
                    <li key={`d-${p.programId}`}>
                      <Link href={`/programs/${p.programId}`} className="mg-cprog__row mg-cprog__link">
                        <Avatar name={r.name} url={r.avatarUrl} size={40} />
                        <span className="mg-cprog__text">
                          <span className="mg-cprog__name">{p.name}</span>
                          <span className="mg-cprog__meta">{t('draftMeta', { name: first(r.name), n: p.workouts })}</span>
                        </span>
                        <span className="mg-btn mg-btn--ghost mg-cprog__btn" aria-hidden="true">
                          {t('open')}
                        </span>
                      </Link>
                    </li>
                  );
                return (
                  <li key={`a-${p.linkId}`}>
                    <Link href={`/coach/students/${r.studentId}`} className="mg-cprog__row mg-cprog__link">
                      <Avatar name={r.name} url={r.avatarUrl} size={40} />
                      <span className="mg-cprog__text">
                        <span className="mg-cprog__name">{t('aiTitle', { name: r.name })}</span>
                        <span className="mg-cprog__meta">{t(p.queued ? 'aiQueued' : 'aiPending')}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {rows.length > 0 && (
          <section className="mg-todo-group" aria-labelledby="with-title">
            <h2 id="with-title" className="mg-todo-group__title">
              {t('withStudents')}
            </h2>
            {withStudents.length ? (
              <ul className="mg-cprog__list">
                {shown.map((p) => {
                  const r = byLink.get(p.coachLinkId!)!;
                  const st = reviewState(p.reviewAt, r.today);
                  const name = first(r.name);
                  const meta = st.key === 'none' ? t('reviewNone', { name }) : st.key === 'today' ? t('reviewToday', { name }) : t(st.key === 'late' ? 'reviewLate' : 'reviewOn', { name, date: dateLabel(st.date) });
                  return (
                    <li key={p.id}>
                      <Link href={`/programs/${p.id}`} className="mg-cprog__row mg-cprog__link">
                        <Avatar name={r.name} url={r.avatarUrl} size={40} />
                        <span className="mg-cprog__text">
                          <span className="mg-cprog__name">{p.name}</span>
                          <span className={st.key === 'late' || st.key === 'today' ? 'mg-cprog__meta mg-cprog__meta--due' : 'mg-cprog__meta'}>{meta}</span>
                        </span>
                        <ChevronRight size={18} aria-hidden="true" className="mg-cprog__chevron" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mg-coach-hint">{t('withStudentsEmpty')}</p>
            )}
            {shown.length < withStudents.length && (
              <Link href="/coach/programs?all=1" replace scroll={false} className="mg-btn mg-btn--ghost mg-cprog__more">
                {t('seeAll', { n: withStudents.length })}
              </Link>
            )}
          </section>
        )}
      </div>
    </>
  );
}
