import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { Avatar } from '@/components/social/Avatar';
import { lastDoneLabel } from '@/lib/fitness/programs-home';
import type { DateISO } from '@/lib/dates';

export interface CurrentProgramView {
  id: string;
  name: string;
  /** Só nos programas prescritos pelo coach. */
  coach: { name: string; avatarUrl: string | null } | null;
  workouts: { id: string; name: string; notes: string | null; last: DateISO | null }[];
}

/**
 * R50 — Programa atual (o mesmo do Hoje), com os treinos à vista e o próximo marcado «A seguir» (nenhum com um treino
 * a meio). Cada treino: quando foi feito pela última vez (sem data se nunca) e a nota, cortada se não couber.
 * Também usado na lista de treinos do programa aberto (`showHead={false}`).
 */
export async function CurrentProgramCard({
  program,
  upNextId,
  today,
  locale,
  showHead = true,
  heading,
}: {
  program: CurrentProgramView;
  upNextId: string | null;
  today: DateISO;
  locale: string;
  showHead?: boolean;
  /** R52 (programa aberto): «Treinos» e «Rodam por esta ordem» por cima da lista. */
  heading?: { title: string; hint: string };
}) {
  const t = await getTranslations('fitness.programsHome');
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const when = (d: DateISO | null) => {
    const l = lastDoneLabel(d, today);
    if (!l) return null;
    return t('last', { when: l.kind === 'today' ? t('today') : l.kind === 'yesterday' ? t('yesterday') : fmt.format(new Date(`${l.date}T00:00:00Z`)).replace('.', '') });
  };
  return (
    <section className="mg-current-program" aria-labelledby={showHead ? 'current-program-title' : heading ? 'program-workouts-title' : undefined}>
      {!showHead && heading && (
        <div className="mg-current-program__list-head">
          <h2 id="program-workouts-title" className="mg-current-program__list-title">
            {heading.title}
          </h2>
          <span className="mg-current-program__list-hint">{heading.hint}</span>
        </div>
      )}
      {showHead && (
        <div className="mg-current-program__head">
          <div className="mg-current-program__titles">
            <span className="mg-current-program__eyebrow">{t('current')}</span>
            <h2 id="current-program-title" className="mg-current-program__name">
              {program.name}
            </h2>
          </div>
          <Link href={`/programs/${program.id}`} className="mg-current-program__open">
            {t('open')}
          </Link>
        </div>
      )}
      {showHead && program.coach && (
        <p className="mg-current-program__coach">
          <Avatar name={program.coach.name} url={program.coach.avatarUrl} size={24} />
          {t('byCoach', { name: program.coach.name })}
        </p>
      )}
      <ol className="mg-current-program__list">
        {program.workouts.map((w, i) => {
          const next = w.id === upNextId;
          const meta = [when(w.last), w.notes].filter(Boolean).join(' · ');
          return (
            <li key={w.id}>
              <Link href={`/workouts/${w.id}`} className={`mg-current-program__row${next ? ' mg-current-program__row--next' : ''}`} aria-current={next ? 'step' : undefined}>
                <span className="mg-current-program__n" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="mg-current-program__text">
                  <span className="mg-current-program__workout">{w.name}</span>
                  {meta && <span className="mg-current-program__meta">{meta}</span>}
                </span>
                {next && <span className="mg-current-program__next">{t('upNext')}</span>}
                <ChevronRight size={18} className="mg-current-program__chevron" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
