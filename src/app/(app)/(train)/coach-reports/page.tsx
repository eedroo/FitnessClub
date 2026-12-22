import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { addDays, formatDateRange, formatMonthYear, fromDbDate } from '@/lib/dates';
import { BodyHeader } from '@/components/body/BodyHeader';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.reports');
  return { title: t('title') };
}

/** «Os meus relatórios» (R34): os relatórios que o aluno recebeu dos coaches, semanais e mensais, do mais recente para o mais antigo. */
export default async function CoachReportsPage() {
  const { userId, locale } = await bodyPage();
  const [t, rows] = await Promise.all([
    getTranslations('coach.reports'),
    db.coachReport.findMany({ where: { studentId: userId }, orderBy: [{ periodStart: 'desc' }, { sentAt: 'desc' }], take: 120, select: { id: true, kind: true, periodStart: true, text: true, seenAt: true } }),
  ]);
  const label = (r: (typeof rows)[number]) => {
    const start = fromDbDate(r.periodStart);
    return r.kind === 'WEEKLY' ? formatDateRange(start, addDays(start, 6), locale) : formatMonthYear(Number(start.slice(0, 4)), Number(start.slice(5, 7)), locale);
  };
  const section = (kind: 'WEEKLY' | 'MONTHLY') => {
    const list = rows.filter((r) => r.kind === kind);
    return (
      <section className="mg-reports__section" aria-labelledby={`reports-${kind}`}>
        <h2 id={`reports-${kind}`} className="mg-body-section-title">
          {t(kind === 'WEEKLY' ? 'weekly' : 'monthly')}
        </h2>
        {list.length ? (
          <ul className="mg-reports__list">
            {list.map((r) => (
              <li key={r.id}>
                <Link href={`/coach-reports/${r.id}`} className={r.seenAt ? 'mg-workout-row mg-reports__row' : 'mg-workout-row mg-reports__row mg-reports__row--new'}>
                  <span className="mg-workout-row__text">
                    <span className="mg-workout-row__name">
                      {label(r)}
                      {!r.seenAt && <span className="mg-reports__new">{t('new')}</span>}
                    </span>
                    <span className="mg-workout-row__meta mg-reports__preview">{r.text}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mg-coach-hint">{t(kind === 'WEEKLY' ? 'emptyWeekly' : 'emptyMonthly')}</p>
        )}
      </section>
    );
  };
  return (
    <>
      <BodyHeader title={t('title')} backHref="/corpo" backLabel={t('back')} />
      <div className="mg-body-shell__main">
        {section('WEEKLY')}
        {section('MONTHLY')}
      </div>
    </>
  );
}
