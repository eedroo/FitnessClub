import { useTranslations } from 'next-intl';
import Image from 'next/image';
import type { XpSummary } from '@/lib/gamification/xp';
import { levelArtHasNumber, levelFrame } from '@/lib/gamification/art';

/**
 * R79 — Topo das Conquistas: o emblema do nível em grande (o número só por cima da arte que não o traz, como no
 * `LevelCard`), a barra, o que falta para o seguinte e as semanas seguidas.
 */
export function LevelHero({ summary }: { summary: XpSummary }) {
  const t = useTranslations('game');
  const pct = Math.round((summary.into / summary.span) * 100);
  return (
    <section className="mg-level-hero" aria-labelledby="mg-level-hero-title">
      <span className="mg-level-hero__seal" aria-hidden="true">
        <Image className="mg-level-hero__frame" src={levelFrame(summary.level)} alt="" width={150} height={150} priority />
        {!levelArtHasNumber(summary.level) && <span className="mg-level-hero__num">{summary.level}</span>}
      </span>
      <h2 id="mg-level-hero-title" className="mg-level-hero__title">
        {t('level', { n: summary.level })}
      </h2>
      <span className="mg-level-hero__bar" role="progressbar" aria-valuemin={0} aria-valuemax={summary.span} aria-valuenow={summary.into} aria-label={t('toNext')}>
        <span className="mg-level-hero__fill" style={{ width: `${pct}%` }} />
      </span>
      <p className="mg-level-hero__meta">{t('ach.toNext', { into: summary.into, span: summary.span, left: summary.span - summary.into, next: summary.level + 1 })}</p>
      {summary.weeks.current > 0 && <p className="mg-level-hero__streak">{t('streak', { n: summary.weeks.current })}</p>}
    </section>
  );
}
