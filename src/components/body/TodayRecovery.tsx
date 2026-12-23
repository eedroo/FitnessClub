import { getTranslations } from 'next-intl/server';
import type { TodayData } from '@/lib/fitness/today-server';

/**
 * Recuperação dos músculos do treino (até 3), com as horas escritas: menos de 48 h azul, 48 a 72 h azul médio,
 * depois cinza. Sem verde nem vermelho: é informação, não um semáforo. `title` diz de que treino são (descanso).
 */
export async function TodayRecovery({ items, title }: { items: TodayData['recovery']; title?: string }) {
  if (!items.length) return null;
  const t = await getTranslations('fitness.today');
  return (
    <section className="mg-recovery" data-tour="today-recovery" aria-label={t('recovery')}>
      <h2 className="mg-recovery__title">{t('recovery')}</h2>
      {title && <p className="mg-recovery__for">{title}</p>}
      <ul className="mg-recovery__list">
        {items.map((r) => (
          <li key={r.group} className={`mg-recovery__item mg-recovery__item--${r.level}`}>
            <span className="mg-recovery__bar" aria-hidden="true" />
            <span className="mg-recovery__name">{t(`groups.${r.group}`)}</span>
            <span className="mg-recovery__hours mg-num">{r.hours == null || r.hours > 96 ? t('longAgo') : t('hoursAgo', { n: r.hours })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
