import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronDown } from 'lucide-react';
import { formatGramsAsKg } from '@/lib/weight';
import { formatClock } from '@/lib/fitness/session';
import { formatDayMonth, type DateISO } from '@/lib/dates';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import type { Comparison, DayStats, SessionTotals } from '@/lib/fitness/progress';

const clock = (s: number) => formatClock(s).replace(/^0(\d):/, '$1:');

/**
 * Métricas do dia (ou de uma sessão) em grelha de 2 colunas. Séries, volume, repetições e tempo sempre visíveis, por
 * esta ordem; as restantes abrem em "Ver todos os dados". Com `compare`, as que se comparam (séries, reps, volume e
 * carga máxima) mostram por baixo a variação contra a última vez do mesmo treino (▲ azul quando sobe; ▼ e "igual" em
 * cinza, nunca a vermelho) e uma nota no fim diz com que data(s). Os números são todos `--text-primary`.
 */
export async function DayMetrics({
  stats,
  compare,
  compareDates,
  compareTime,
  hide = [],
}: {
  stats: DayStats;
  /** Mosaicos a esconder (ex.: no resumo de uma sessão, "tempo de sessão" repete a duração). */
  hide?: string[];
  compare?: Record<keyof SessionTotals, Comparison | null> | null;
  compareDates?: DateISO[];
  /** Duração contra a das últimas vezes do mesmo treino (segundos). */
  compareTime?: { current: number; previous: number } | null;
}) {
  const [t, tc, raw] = await Promise.all([getTranslations('fitness.day.metrics'), getTranslations('fitness.compare'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const loc = intlLocale(locale);
  const kg = (g: number) => t('kg', { kg: formatGramsAsKg(g, loc) });
  const pct = new Intl.NumberFormat(loc, { maximumFractionDigits: 1 });
  const delta = (c: Comparison | null | undefined, fmt: (n: number) => string) => {
    if (!c) return null;
    if (c.delta === 0) return { up: false, text: tc('same') };
    return { up: c.delta > 0, text: `${c.delta < 0 ? '▼' : '▲'} ${fmt(Math.abs(c.delta))}${c.pct != null ? ` (${pct.format(Math.abs(c.pct))} %)` : ''}` };
  };
  const items: { kind: string; value: string; delta?: { up: boolean; text: string } | null }[] = [
    { kind: 'sets', value: String(stats.sets), delta: delta(compare?.sets, String) },
    { kind: 'volume', value: kg(stats.volumeGrams), delta: delta(compare?.volumeGrams, kg) },
    { kind: 'reps', value: String(stats.reps), delta: delta(compare?.reps, String) },
    {
      kind: 'duration',
      value: stats.durationSec != null ? clock(stats.durationSec) : '–',
      delta: compareTime
        ? // Menos de um minuto de diferença conta como «igual» (o relógio não é precisão de treino).
          delta({ value: compareTime.current, delta: Math.abs(compareTime.current - compareTime.previous) < 60 ? 0 : compareTime.current - compareTime.previous, pct: compareTime.previous ? Math.round(((compareTime.current - compareTime.previous) / compareTime.previous) * 1000) / 10 : null }, (s) => t('minutes', { n: Math.round(s / 60) }))
        : null,
    },
    { kind: 'exercises', value: String(stats.exercises) },
    ...(compare?.topWeightGrams ? [{ kind: 'top', value: kg(compare.topWeightGrams.value), delta: delta(compare.topWeightGrams, kg) }] : []),
    { kind: 'rest', value: stats.avgRestSec != null ? clock(stats.avgRestSec) : '–' },
    { kind: 'session', value: clock(stats.sessionTimeSec) },
    { kind: 'prs', value: String(stats.prs) },
  ];
  const shown = items.filter((m) => !hide.includes(m.kind));
  // Sempre visíveis: séries, volume, repetições e tempo (a duração; sem ela, o tempo de sessão).
  const timeKind = shown.some((m) => m.kind === 'duration') ? 'duration' : 'session';
  const main = shown.filter((m) => ['sets', 'volume', 'reps', timeKind].includes(m.kind));
  const more = shown.filter((m) => !main.includes(m));
  const tile = (m: (typeof items)[number]) => (
    <li key={m.kind} className={`mg-day-metrics__metric mg-day-metrics__metric--${m.kind}`}>
      <span className="mg-day-metrics__label">{t(m.kind)}</span>
      <span className="mg-day-metrics__value">{m.value}</span>
      {m.delta && <span className={`mg-day-metrics__delta${m.delta.up ? ' mg-day-metrics__delta--up' : ''}`}>{m.delta.text}</span>}
    </li>
  );
  return (
    <div className="mg-day-metrics__wrap">
      <ul className="mg-day-metrics">{main.map(tile)}</ul>
      {more.length > 0 && (
        <details className="mg-day-metrics__more">
          <summary className="mg-day-metrics__more-summary">
            {t('showAll')}
            <ChevronDown className="mg-day-metrics__more-chevron" size={20} strokeWidth={1.75} aria-hidden="true" />
          </summary>
          <ul className="mg-day-metrics mg-day-metrics--more">{more.map(tile)}</ul>
        </details>
      )}
      {compare && compareDates?.length ? (
        <p className="mg-day-metrics__note">{tc('note', { dates: compareDates.map((d) => formatDayMonth(d, locale)).join(', ') })}</p>
      ) : null}
    </div>
  );
}
