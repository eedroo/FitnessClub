import { getTranslations } from 'next-intl/server';
import { Check } from 'lucide-react';
import type { AppConfig } from '@/lib/config/config';

/**
 * Grátis e Premium na home (R80), com os limites que estão mesmo em vigor (Admin › Configuração). Sem preços: ainda não
 * há pagamentos. A IA só aparece quando está ligada para os utilizadores.
 */
export async function HomePlans({ paywall, ai }: { paywall: AppConfig['paywall']; ai: boolean }) {
  const t = await getTranslations('landing.plans');
  const free = [t('free.log'), t('free.club'), t('free.limits', { programs: paywall.freePrograms, workouts: paywall.freeWorkoutsPerProgram }), t('free.exercises', { n: paywall.freeCustomExercises }), t('free.charts', { n: paywall.freeChartMonths })];
  const premium = [t('premium.all'), t('premium.limits'), t('premium.charts'), ...(ai ? [t('premium.ai')] : [])];
  return (
    <section className="mg-plans" id="plans">
      <div className="mg-clp__wrap">
        <header className="mg-clp__head" data-reveal>
          <h2 className="mg-clp__h2">{t('title')}</h2>
          <p className="mg-clp__lead">{t('lead')}</p>
        </header>
        <div className="mg-plans__grid">
          <Plan name={t('free.name')} text={t('free.text')} items={free} />
          <Plan name={t('premium.name')} text={t('premium.text')} items={premium} strong />
        </div>
      </div>
    </section>
  );
}

function Plan({ name, text, items, strong }: { name: string; text: string; items: string[]; strong?: boolean }) {
  return (
    <article className={strong ? 'mg-plans__plan mg-plans__plan--strong' : 'mg-plans__plan'} data-reveal>
      <h3>{name}</h3>
      <p>{text}</p>
      <ul role="list">
        {items.map((i) => (
          <li key={i}>
            <Check size={18} aria-hidden="true" />
            {i}
          </li>
        ))}
      </ul>
    </article>
  );
}
