import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import Link from '@/components/ui/Link';
import { intlLocale, isAppLocale } from '@/i18n/locales';
import { weekdayName } from './TodayHero';

/** «Próximo treino, quinta» e o nome (depois do treino); toca para ver o programa. */
export async function NextWorkout({ name, date, href }: { name: string; date: string | null; href: string }) {
  const [t, raw] = await Promise.all([getTranslations('fitness.today'), getLocale()]);
  const loc = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  return (
    <Link href={href} className="mg-next-workout">
      <span className="mg-next-workout__text">
        <span className="mg-next-workout__label">{date ? t('next', { day: weekdayName(date, loc) }) : t('nextNoDate')}</span>
        <span className="mg-next-workout__name">{name}</span>
      </span>
      <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
    </Link>
  );
}
