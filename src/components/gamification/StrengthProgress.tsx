import { getLocale, getTranslations } from 'next-intl/server';
import { STRENGTH_TIERS, type StrengthLevel } from '@/lib/gamification/strength';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import { formatGramsAsKg } from '@/lib/weight';
import Image from 'next/image';
import Link from '@/components/ui/Link';
import { tierArt } from '@/lib/gamification/art';

/**
 * R73 — Nível de força numa só linha (topo do exercício): medalha, nome, o que falta, barra e «1RM de 224 kg, Platina
 * aos 245 kg» (ou reps, ou segundos). Junta o selo e o bloco de «Detalhes e ações»; tocar abre as conquistas. A
 * explicação dos halteres fica por baixo. Só a própria pessoa vê (quem chama decide).
 */
export async function StrengthRow({
  level,
  e1rmGrams,
  bodyGrams,
  load,
  href = '/achievements?view=strength',
  title,
}: {
  level: StrengthLevel;
  e1rmGrams: number | null;
  bodyGrams: number | null;
  load: 'pair' | 'single' | null;
  /** R79: nas Conquistas leva ao exercício; no exercício, às Conquistas (parte Força). */
  href?: string;
  /** R79: nome do exercício por cima (lista das Conquistas). */
  title?: string;
}) {
  const [t, raw] = await Promise.all([getTranslations('game'), getLocale()]);
  const locale = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  const kg = (g: number) => `${formatGramsAsKg(Math.round(g / 500) * 500, locale)} kg`;
  const idx = level.tier ? STRENGTH_TIERS.indexOf(level.tier) : -1;
  const nextTier = STRENGTH_TIERS[idx + 1] ?? null;
  const unit = (n: number) => (level.by === 'sec' ? t('strength.sec', { n }) : t('strength.reps', { n }));
  let now: string;
  let target: string | null = null;
  let missing: string | null = null;
  if (level.by === 'ratio') {
    now = kg(e1rmGrams ?? 0);
    if (level.next != null && bodyGrams) {
      const goal = level.next * bodyGrams;
      target = kg(goal);
      missing = kg(Math.max(0, goal - (e1rmGrams ?? 0)));
    }
  } else {
    now = unit(level.value);
    if (level.next != null) {
      target = unit(level.next);
      missing = unit(level.next - level.value);
    }
  }
  const name = level.tier ? t(`tiers.${level.tier}`) : t('strength.belowBronze');
  const line =
    target && nextTier
      ? t(level.by === 'ratio' ? 'strength.rowRatio' : 'strength.rowBest', { v: now, tier: t(`tiers.${nextTier}`), target })
      : t(level.by === 'ratio' ? 'strength.rowRatioTop' : 'strength.rowBestTop', { v: now });
  return (
    <section className="mg-strength-row" aria-label={title ?? t('strength.title')}>
      <Link href={href} className="mg-strength-row__link">
        {level.tier ? (
          <Image className="mg-strength-row__medal" src={tierArt(level.tier)} alt="" width={44} height={44} />
        ) : (
          <span className="mg-strength-row__medal mg-strength-row__medal--none" aria-hidden="true" />
        )}
        <span className="mg-strength-row__body">
          {title && <span className="mg-strength-row__title">{title}</span>}
          <span className="mg-strength-row__top">
            <span className="mg-strength-row__name">
              <span className="mg-visually-hidden">{t('strength.title')}: </span>
              {name}
            </span>
            {missing && <span className="mg-strength-row__missing">{t('strength.missing', { v: missing })}</span>}
          </span>
          <span className="mg-badges__bar" role="progressbar" aria-label={t('strength.title')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level.progress * 100)}>
            <span className={`mg-badges__fill mg-game__fill--${level.tier ?? 'none'}`} style={{ width: `${Math.round(level.progress * 100)}%` }} />
          </span>
          <span className="mg-strength-row__line">{line}</span>
        </span>
      </Link>
      {load && level.by === 'ratio' && <p className="mg-strength-row__hint">{t(load === 'pair' ? 'strength.dumbbells' : 'strength.oneDumbbell')}</p>}
    </section>
  );
}
