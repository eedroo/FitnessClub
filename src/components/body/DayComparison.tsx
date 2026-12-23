import type { ReactNode } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { formatGramsAsKg } from '@/lib/weight';
import { intlLocale, isAppLocale } from '@/i18n/locales';
import type { ExerciseDelta } from '@/lib/fitness/today';

export interface DayComparisonRow {
  id: string;
  name: string;
  /** Séries da carga mais alta: repetições (ou segundos) e a carga. */
  reps: (number | null)[];
  durations: (number | null)[];
  weightGrams: number | null;
  delta: ExerciseDelta;
}

const SHOWN = 3;

/**
 * Cada exercício de hoje contra a última vez: subida em azul; igual ou menos em cinza (descer não é erro). Mostra
 * 3 e o resto em «Ver os N exercícios»; `footer` (partilhar o dia) fecha o cartão.
 */
export async function DayComparison({ rows, footer }: { rows: DayComparisonRow[]; footer?: ReactNode }) {
  if (!rows.length) return null;
  const [t, raw] = await Promise.all([getTranslations('fitness.today'), getLocale()]);
  const loc = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  const label = (d: ExerciseDelta) => {
    if (d.kind === 'new') return t('new');
    if (d.kind === 'same') return t('same');
    const sign = d.delta > 0 ? '+' : '−';
    const n = Math.abs(d.delta);
    if (d.kind === 'weight') return t('deltaKg', { sign, kg: formatGramsAsKg(n, loc) });
    if (d.kind === 'time') return t('deltaTime', { sign, n });
    return t('deltaReps', { sign, n });
  };
  const line = (r: DayComparisonRow) => {
    const reps = r.reps.some((x) => x != null) ? r.reps.map((x) => x ?? '–').join(' · ') : r.durations.map((x) => `${x ?? '–'} s`).join(' · ');
    return r.weightGrams ? `${reps} × ${formatGramsAsKg(r.weightGrams, loc)} kg` : reps;
  };
  const row = (r: DayComparisonRow) => {
    const up = r.delta.kind !== 'new' && r.delta.kind !== 'same' && r.delta.delta > 0;
    return (
      <li key={r.id}>
        <Link href={`/exercises/${r.id}`} className="mg-day-compare__row">
          <span className="mg-day-compare__text">
            <span className="mg-day-compare__name">{r.name}</span>
            <span className="mg-day-compare__sets mg-num">{line(r)}</span>
          </span>
          <span className={`mg-day-compare__delta mg-num${up ? ' mg-day-compare__delta--up' : ''}`}>{label(r.delta)}</span>
        </Link>
      </li>
    );
  };
  return (
    <section className="mg-day-compare" aria-label={t('compareTitle')}>
      <h2 className="mg-day-compare__title">{t('compareTitle')}</h2>
      <ul className="mg-day-compare__list">{rows.slice(0, SHOWN).map(row)}</ul>
      {rows.length > SHOWN && (
        <details className="mg-day-compare__more">
          <summary className="mg-day-compare__toggle">{t('seeAll', { n: rows.length })}</summary>
          <ul className="mg-day-compare__list">{rows.slice(SHOWN).map(row)}</ul>
        </details>
      )}
      {footer}
    </section>
  );
}
