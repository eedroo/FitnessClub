import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Search } from 'lucide-react';
import { appUrl } from '@/lib/env';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { activeStudentCount, coachInviteBlock, currentInvite } from '@/lib/coach/links';
import { coachStudents } from '@/lib/coach/area';
import { sortAndFilter, STUDENT_FILTERS, STUDENT_SORTS, type StudentFilter, type StudentSort } from '@/lib/coach/stats';
import { BodyHeader } from '@/components/body/BodyHeader';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { CoachInviteSheet } from '@/components/coach/CoachInviteSheet';
import { CoachStudentRows } from '@/components/coach/CoachStudentRows';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.area');
  return { title: t('studentsTitle') };
}

/** Sem acentos e sem maiúsculas, para «ines» encontrar «Inês». */
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * Área do coach › Alunos (R58): procura, Todos / Atenção / Hoje com o número de cada, uma linha por aluno (quem precisa
 * de atenção primeiro), Convidar numa folha e, no menu «…», ordenar, alertas, conversas antigas e pedir uma
 * funcionalidade. As vagas ficam no fim. Número fixo de consultas, seja qual for o número de alunos.
 */
export default async function CoachStudentsPage({ searchParams }: { searchParams: { sort?: string; filter?: string; q?: string } }) {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const sort: StudentSort = (STUDENT_SORTS as string[]).includes(searchParams.sort ?? '') ? (searchParams.sort as StudentSort) : 'alerts';
  const filter: StudentFilter = (STUDENT_FILTERS as string[]).includes(searchParams.filter ?? '') ? (searchParams.filter as StudentFilter) : 'all';
  const q = (searchParams.q ?? '').trim().slice(0, 60);
  const [t, ta, tm, all, block, used, invite] = await Promise.all([
    getTranslations('coach.students'),
    getTranslations('coach.area'),
    getTranslations('coach.studentsMenu'),
    coachStudents(userId, { sort }),
    coachInviteBlock(userId),
    activeStudentCount(userId),
    currentInvite(userId),
  ]);
  const found = q ? all.filter((r) => fold(r.name).includes(fold(q))) : all;
  const counts = Object.fromEntries(STUDENT_FILTERS.map((f) => [f, sortAndFilter(found, sort, f).length])) as Record<StudentFilter, number>;
  const rows = sortAndFilter(found, sort, filter);
  const base = appUrl().replace(/\/$/, '');
  const href = (p: { sort?: string; filter?: string }) => {
    const qs = new URLSearchParams({ sort: p.sort ?? sort, filter: p.filter ?? filter });
    if (q) qs.set('q', q);
    return `/coach/students?${qs}`;
  };
  const menu = (
    <ActionMenu
      label={tm('label')}
      items={[
        ...STUDENT_SORTS.map((s) => ({ key: `sort-${s}`, label: `${s === sort ? '✓ ' : ''}${tm('sortBy', { by: t(`sort.${s}`) })}`, href: href({ sort: s }) })),
        { key: 'alerts', label: tm('alerts'), href: '/coach/students/options#alerts' },
        { key: 'archives', label: tm('archives'), href: '/coach/students/options#archives' },
        { key: 'request', label: tm('request'), href: '/coach/students/options#request' },
      ]}
    />
  );
  return (
    <>
      <BodyHeader
        title={ta('studentsTitle')}
        settings={false}
        actions={
          <>
            <span data-tour="coach-students-menu">{menu}</span>
            <CoachInviteSheet url={invite ? `${base}/c/${invite.token}` : null} code={invite?.code ?? null} block={block} used={used} seats={ctx.profile.seats} />
          </>
        }
      />
      <div className="mg-body-shell__main mg-todo-page">
        {all.length > 0 && (
          <form className="mg-student-search" role="search" action="/coach/students">
            <Search size={18} className="mg-student-search__icon" aria-hidden="true" />
            <input type="search" name="q" defaultValue={q} placeholder={tm('search')} aria-label={tm('search')} className="mg-student-search__input" maxLength={60} />
            <input type="hidden" name="sort" value={sort} />
            <input type="hidden" name="filter" value={filter} />
          </form>
        )}
        {all.length > 0 && (
          <nav className="mg-todo-tabs mg-todo-tabs--three" aria-label={t('filterLabel')}>
            {STUDENT_FILTERS.map((f) => (
              <Link key={f} href={href({ filter: f })} replace className={f === filter ? 'mg-todo-tabs__tab mg-todo-tabs__tab--on' : 'mg-todo-tabs__tab'} aria-current={f === filter ? 'page' : undefined}>
                {tm(`filter.${f}`, { n: counts[f] })}
              </Link>
            ))}
          </nav>
        )}
        {rows.length ? (
          <section className="mg-todo-group" aria-label={ta('studentsTitle')}>
            <CoachStudentRows rows={rows} locale={locale} />
          </section>
        ) : (
          <p className="mg-coach-hint mg-todo-page__empty">{all.length ? t('filteredEmpty') : ta('noStudents')}</p>
        )}
        <p className="mg-coach-hint mg-student-seats">{ta('seats', { n: used, seats: ctx.profile.seats })}</p>
      </div>
    </>
  );
}
