import { getLocale, getTranslations } from 'next-intl/server';
import { Trophy } from 'lucide-react';
import { formatGramsAsKg } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import type { ExerciseProgress } from '@/lib/body/queries';
import { ShowMore } from '@/components/ui/ShowMore';

/** R73 — Melhor peso e melhor 1RM estimado em destaque e «Mais repetições por peso» (cinco e «Ver todos»), com as datas. */
export async function ExerciseRecords({ records }: { records: ExerciseProgress['records'] }) {
  const [t, raw] = await Promise.all([getTranslations('fitness.records'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const kg = (g: number) => formatGramsAsKg(g, intlLocale(locale));
  // R73: datas curtas («17 de dezembro»; com o ano se não for este).
  const thisYear = new Date().getUTCFullYear();
  const dm = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const dmy = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shortDate = (d: string) => (Number(d.slice(0, 4)) === thisYear ? dm : dmy).format(new Date(`${d}T00:00:00Z`));
  if (!records.weight && !records.e1rm && !records.repsAtWeight.length) return <p className="mg-body-empty">{t('empty')}</p>;
  const best = (label: string, grams: number, date: string) => (
    <li className="mg-ex-records__best">
      <Trophy className="mg-ex-records__trophy" size={18} aria-hidden="true" />
      <span className="mg-ex-records__label">{label}</span>
      <span className="mg-ex-records__big">
        {kg(grams)} <small>kg</small>
      </span>
      <span className="mg-ex-records__date">{shortDate(date)}</span>
    </li>
  );
  const reps = records.repsAtWeight;
  return (
    <div className="mg-ex-records">
      {(records.weight || records.e1rm) && (
        <ul className="mg-ex-records__bests">
          {records.weight && best(t('bestWeight'), records.weight.grams, records.weight.date)}
          {records.e1rm && best(t('bestE1rmShort'), records.e1rm.grams, records.e1rm.date)}
        </ul>
      )}
      {reps.length > 0 && (
        <section className="mg-ex-records__reps" aria-labelledby="ex-records-reps">
          <h3 id="ex-records-reps" className="mg-ex-records__title">
            {t('repsTitle')}
          </h3>
          {/* R73: cinco à vista e «Ver todos» (nenhum se perde). */}
          <ShowMore className="mg-ex-records__list" moreLabel={t('seeAll', { n: reps.length })}>
            {reps.map((r) => (
              <li key={`${r.weightGrams}-${r.date}`} className="mg-ex-records__row">
                <span className="mg-ex-records__what">
                  <span>{r.weightGrams ? t('kg', { kg: kg(r.weightGrams) }) : t('repsBody')}</span>
                  <span className="mg-ex-records__date">{shortDate(r.date)}</span>
                </span>
                <span className="mg-ex-records__value">{t('reps', { n: r.reps })}</span>
              </li>
            ))}
          </ShowMore>
        </section>
      )}
    </div>
  );
}
