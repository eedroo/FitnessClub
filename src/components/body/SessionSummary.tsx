import Link from '@/components/ui/Link';
import { getLocale, getTranslations } from 'next-intl/server';
import { formatDayMonth, formatLongDate, formatMonthYear } from '@/lib/dates';
import { formatGramsAsKg } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import type { SessionListItem, SessionSummary as Summary } from '@/lib/fitness/queries';
import type { ActivityListItem } from '@/lib/activities/queries';
import { ActivityRow } from '@/components/activities/ActivityRow';
import { formatClock } from '@/lib/fitness/session';
import { formatDuration, timeUnit } from '@/lib/fitness/duration';
import { compareTotals, compareWithPrevious, summarize } from '@/lib/fitness/progress';
import { DayMetrics } from './DayMetrics';
import { ChevronDown } from 'lucide-react';
import { exerciseHeadline } from '@/lib/fitness/history';
import { lastTimeLine } from '@/lib/fitness/session-panel';
import { CompareCard } from './CompareCard';

const vals = (s: { reps: number | null; weightGrams: number | null; durationSec: number | null }) => ({
  reps: s.reps ?? undefined,
  weightGrams: s.weightGrams ?? undefined,
  durationSec: s.durationSec ?? undefined,
});

async function localeTools() {
  const raw = await getLocale();
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  return { locale, kg: (g: number) => formatGramsAsKg(g, intlLocale(locale)) };
}

/**
 * Resumo de uma sessão: números grandes, a comparação com a sessão anterior do mesmo treino (volume, carga máxima,
 * reps, séries) e, por exercício, as séries e a comparação com a última vez. `fresh` anima a entrada ao terminar.
 */
export async function SessionSummary({
  summary,
  fresh,
  share,
  coach,
  athlete,
}: {
  summary: Summary;
  /** R53 — vista do atleta: exercícios num cartão, cada um abre a comparação completa e o histórico. */
  athlete?: boolean;
  fresh: boolean;
  share?: React.ReactNode;
  /** Visto pelo coach: os exercícios abrem o histórico do aluno e cada um leva a revisão (alvo, sugestão, resultado). */
  coach?: { studentId: string; reviews: Record<string, React.ReactNode> };
}) {
  const [t, { locale, kg }] = await Promise.all([getTranslations('fitness.summary'), localeTools()]);
  const prs = summary.byExercise.reduce((n, g) => n + g.sets.filter((s) => s.prKinds.length > 0).length, 0);
  // Os mesmos mosaicos do Dia, com a variação contra a última vez do mesmo treino dentro de cada número.
  const stats = {
    sets: summary.sets,
    reps: summary.reps,
    exercises: summary.exercises,
    volumeGrams: summary.volumeGrams,
    durationSec: summary.durationSec,
    sessionTimeSec: summary.durationSec,
    avgRestSec: summary.avgRestSec,
    prs,
  };
  return (
    <section className={`mg-session-summary${fresh ? ' mg-session-summary--fresh' : ''}`} aria-label={t('title')}>
      {fresh && <p className="mg-body-section-title">{t('well')}</p>}
      <p className="mg-session-row__meta">{formatLongDate(summary.date, locale)}</p>
      <DayMetrics
        stats={stats}
        hide={['session']}
        compare={summary.previous ? compareTotals(summary.totals, summary.previous.totals) : null}
        compareDates={summary.previous ? [summary.previous.date] : undefined}
      />
      {/* Partilhar na comunidade, logo a seguir às métricas */}
      {share}
      {athlete && !coach ? (
        <SessionExercises summary={summary} />
      ) : (
        <>
      <h2 className="mg-body-section-title">{t('byExercise')}</h2>
      {summary.byExercise.map(({ exercise, sets, previous }) => (
        <div key={exercise.id} className="mg-session-summary__ex">
          <Link
            href={coach ? `/coach/students/${coach.studentId}/exercises/${encodeURIComponent(exercise.id)}` : `/exercises/${encodeURIComponent(exercise.id)}`}
            className="mg-session-row__name"
          >
            {exercise.name}
          </Link>
          <span className="mg-session-row__meta">
            {sets
              .map((s) =>
                s.durationSec != null
                  ? timeUnit(exercise) === 'min'
                    ? t('minutesShort', { n: formatDuration(s.durationSec, 'min', intlLocale(locale)) })
                    : t('secondsShort', { n: s.durationSec })
                  : s.weightGrams != null
                    ? `${t('kgValue', { kg: kg(s.weightGrams) })} × ${s.reps ?? 0}`
                    : String(s.reps ?? 0),
              )
              .join(', ')}
          </span>
          {previous ? (
            <CompareCard comparison={compareWithPrevious(summarize(sets.map(vals)), summarize(previous.sets.map(vals)))} />
          ) : (
            <span className="mg-session-row__meta">{t('firstTime')}</span>
          )}
          {coach?.reviews[exercise.id]}
        </div>
      ))}
        </>
      )}
    </section>
  );
}

/**
 * R53 — Exercícios da sessão (vista do atleta): cada linha mostra as séries e o destaque contra a última vez (carga,
 * repetições ou «igual»; «Primeira vez» sem com que comparar) e abre a comparação completa com a ligação ao histórico.
 * Com mais de quatro, os três primeiros ficam à vista e os outros abrem em «Ver os N exercícios».
 */
async function SessionExercises({ summary }: { summary: Summary }) {
  const [t, th, { locale, kg }] = await Promise.all([getTranslations('fitness.summary'), getTranslations('fitness.timeline'), localeTools()]);
  const loc = intlLocale(locale);
  const setsLine = (exercise: Summary['byExercise'][number]['exercise'], sets: Summary['byExercise'][number]['sets']) => {
    if (sets.some((s) => s.durationSec != null))
      return sets.map((s) => (timeUnit(exercise) === 'min' ? t('minutesShort', { n: formatDuration(s.durationSec ?? 0, 'min', loc) }) : t('secondsShort', { n: s.durationSec ?? 0 }))).join(' · ');
    const line = lastTimeLine(sets);
    if (line.kind === 'same') return `${line.sets.map((s) => s.reps ?? 0).join(' · ')} × ${t('kgValue', { kg: kg(line.weightGrams) })}`;
    if (line.kind === 'perSet') return line.sets.map((s) => (s.weightGrams != null ? `${s.reps} × ${kg(s.weightGrams)}` : String(s.reps))).join(' · ');
    return line.sets.map((s) => s.reps ?? 0).join(' · ');
  };
  const headline = (sets: Summary['byExercise'][number]['sets'], previous: Summary['byExercise'][number]['previous']) => {
    const h = exerciseHeadline(sets, previous?.sets ?? null);
    const sign = (n: number) => (n > 0 ? '+' : '−');
    switch (h.kind) {
      case 'first':
        return { up: false, text: t('firstTime') };
      case 'same':
        return { up: false, text: th('same') };
      case 'kg':
        return { up: h.delta > 0, text: `${sign(h.delta)}${t('kgValue', { kg: kg(Math.abs(h.delta)) })}` };
      case 'reps':
        return { up: h.delta > 0, text: `${sign(h.delta)}${th('reps', { n: Math.abs(h.delta) })}` };
      case 'sec':
        return { up: h.delta > 0, text: `${sign(h.delta)}${t('secondsShort', { n: Math.abs(h.delta) })}` };
    }
  };
  const item = ({ exercise, sets, previous }: Summary['byExercise'][number]) => {
    const h = headline(sets, previous);
    return (
      <details key={exercise.id} className="mg-done-ex">
        <summary className="mg-done-ex__summary">
          <span className="mg-done-ex__text">
            <span className="mg-done-ex__name">{exercise.name}</span>
            <span className="mg-done-ex__sets">{setsLine(exercise, sets)}</span>
          </span>
          <span className={`mg-done-ex__delta${h.up ? ' mg-done-ex__delta--up' : ''}`}>{h.text}</span>
          <ChevronDown className="mg-done-ex__chevron" size={18} aria-hidden="true" />
        </summary>
        <div className="mg-done-ex__body">
          {previous ? <CompareCard comparison={compareWithPrevious(summarize(sets.map(vals)), summarize(previous.sets.map(vals)))} /> : <p className="mg-session-row__meta">{t('firstTime')}</p>}
          <Link href={`/exercises/${encodeURIComponent(exercise.id)}`} className="mg-done-ex__history">
            {th('exerciseHistory')}
          </Link>
        </div>
      </details>
    );
  };
  const all = summary.byExercise;
  const fold = all.length > 4;
  return (
    <section className="mg-done-exs" aria-labelledby="done-exs-title">
      <h2 id="done-exs-title" className="mg-done-exs__title">
        {t('byExercise')}
      </h2>
      {(fold ? all.slice(0, 3) : all).map(item)}
      {fold && (
        <details className="mg-done-exs__more">
          <summary className="mg-done-exs__more-summary">{th('allExercises', { n: all.length })}</summary>
          {all.slice(3).map(item)}
        </details>
      )}
    </section>
  );
}

export async function SessionRow({ session, href }: { session: SessionListItem; href?: string }) {
  const [t, { locale }] = await Promise.all([getTranslations('fitness.sessions'), localeTools()]);
  return (
    <Link href={href ?? `/sessions/${session.id}`} className="mg-session-row">
      <span className="mg-session-row__text">
        <span className="mg-session-row__name">{session.name ?? t('free')}</span>
        <span className="mg-session-row__meta">{t('sets', { n: session.sets })}</span>
      </span>
      <span className="mg-session-row__time">
        {formatDayMonth(session.date, locale)} · {formatClock(session.durationSec)}
      </span>
    </Link>
  );
}

/** Sessões e atividades agrupadas por mês, mais recentes primeiro. */
export async function SessionList({ sessions, activities = [] }: { sessions: SessionListItem[]; activities?: ActivityListItem[] }) {
  const [t, { locale }] = await Promise.all([getTranslations('fitness.sessions'), localeTools()]);
  if (!sessions.length && !activities.length) return <p className="mg-body-empty">{t('empty')}</p>;
  type Entry = { key: string; date: string; startedAt: string; node: React.ReactNode };
  const entries: Entry[] = [
    ...sessions.map((s) => ({ key: `s-${s.id}`, date: s.date, startedAt: s.startedAt, node: <SessionRow session={s} /> })),
    ...activities.map((a) => ({ key: `a-${a.id}`, date: a.date, startedAt: a.startedAt, node: <ActivityRow activity={a} locale={locale} /> })),
    // Pelo dia do treino (o mais recente em cima) e, no mesmo dia, pela hora; um treino registado mais tarde com a
    // data de outro dia fica no dia dele.
  ].sort((a, b) => b.date.localeCompare(a.date) || b.startedAt.localeCompare(a.startedAt));
  const months = new Map<string, Entry[]>();
  for (const e of entries) {
    const k = e.date.slice(0, 7);
    months.set(k, [...(months.get(k) ?? []), e]);
  }
  return (
    <>
      {[...months.entries()].map(([k, list]) => (
        <section key={k} aria-label={formatMonthYear(Number(k.slice(0, 4)), Number(k.slice(5, 7)), locale)}>
          <h2 className="mg-body-section-title">{formatMonthYear(Number(k.slice(0, 4)), Number(k.slice(5, 7)), locale)}</h2>
          <ul className="mg-session-list">
            {list.map((e) => (
              <li key={e.key}>{e.node}</li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
