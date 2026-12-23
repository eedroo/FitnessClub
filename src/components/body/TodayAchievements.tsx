import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { badgeArt } from '@/lib/gamification/art';
import type { BadgeId } from '@/lib/gamification/badges';
import { formatGramsAsKg } from '@/lib/weight';
import { intlLocale, isAppLocale } from '@/i18n/locales';

/** Recordes e emblemas ganhos hoje (os dados já vêm do dia e do UserGame: nenhuma consulta a mais). */
export async function TodayAchievements({ prs, badges }: { prs: { exercise: string; weightGrams: number }[]; badges: BadgeId[] }) {
  if (!prs.length && !badges.length) return null;
  const [t, tg, raw] = await Promise.all([getTranslations('fitness.today'), getTranslations('game'), getLocale()]);
  const loc = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  return (
    <section className="mg-today-wins" aria-label={t('achievements')}>
      <h2 className="mg-today-wins__title">{t('achievements')}</h2>
      <ul className="mg-today-wins__list">
        {prs.map((p) => (
          <li key={p.exercise} className="mg-today-wins__item">
            <MagicIcon name="trophy" size="sm" decorative /> {t('prLine', { exercise: p.exercise, kg: formatGramsAsKg(p.weightGrams, loc) })}
          </li>
        ))}
        {badges.map((b) => (
          <li key={b} className="mg-today-wins__item">
            <Image src={badgeArt(b)} alt="" width={28} height={28} /> {t('badgeLine', { name: tg(`badges.${b}.name`) })}
          </li>
        ))}
      </ul>
    </section>
  );
}
