import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import type { XpSummary } from '@/lib/gamification/xp';

/** R50 — Nível e XP numa linha fina (Treinos); abre as conquistas. */
export async function XpLine({ summary }: { summary: XpSummary }) {
  const t = await getTranslations('game');
  const pct = Math.round((summary.into / summary.span) * 100);
  return (
    <Link href="/achievements" className="mg-xp-line">
      <span className="mg-xp-line__level">{t('level', { n: summary.level })}</span>
      <span className="mg-xp-line__bar" role="progressbar" aria-valuemin={0} aria-valuemax={summary.span} aria-valuenow={summary.into} aria-label={t('toNext')}>
        <span className="mg-xp-line__fill" style={{ width: `${pct}%` }} />
      </span>
      <span className="mg-xp-line__xp">{t('xpOf', { into: summary.into, span: summary.span })}</span>
    </Link>
  );
}
