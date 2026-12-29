import { getTranslations } from 'next-intl/server';
import { ShieldAlert } from 'lucide-react';
import { moderationStatus } from '@/lib/moderation/server';
import { isRule } from '@/lib/moderation/rules';
import { formatLongDate, todayInTz } from '@/lib/dates';
import type { AppLocale } from '@/i18n/locales';
import { ModerationSeenButton } from './ModerationSeenButton';

/**
 * R85 — No Feed: a suspensão da comunidade (porquê e até quando, e o que continua a poder fazer) e os avisos de
 * conteúdo escondido ainda por ver. Quem denunciou nunca aparece.
 */
export async function ModerationNotice({ userId, locale }: { userId: string; locale: AppLocale }) {
  const status = await moderationStatus(userId);
  if (!status.suspended && !status.warnings.length) return null;
  const t = await getTranslations('moderation');
  const rule = (r: string | null | undefined) => t(`rules.${isRule(r) ? r : 'other'}`);
  return (
    <>
      {status.suspended && (
        <section className="mg-moderation" role="status">
          <ShieldAlert size={22} aria-hidden className="mg-moderation__icon" />
          <div className="mg-moderation__body">
            <h2 className="mg-moderation__title">{t('suspended.title')}</h2>
            <p className="mg-moderation__text">
              {status.suspended.until
                ? t('suspended.until', { date: formatLongDate(todayInTz(status.timezone, new Date(status.suspended.until)), locale), rule: rule(status.suspended.rule) })
                : t('suspended.forever', { rule: rule(status.suspended.rule) })}
            </p>
            <p className="mg-moderation__text">{t('suspended.keeps')}</p>
          </div>
        </section>
      )}
      {status.warnings.length > 0 && (
        <section className="mg-moderation" role="status">
          <ShieldAlert size={22} aria-hidden className="mg-moderation__icon" />
          <div className="mg-moderation__body">
            <h2 className="mg-moderation__title">{t('warning.title')}</h2>
            {status.warnings.map((w) => (
              <p key={w.id} className="mg-moderation__text">
                {t(w.target === 'POST' ? 'warning.post' : w.target === 'COMMENT' ? 'warning.comment' : 'warning.other', { rule: rule(w.rule) })}
              </p>
            ))}
            <ModerationSeenButton label={t('warning.ok')} />
          </div>
        </section>
      )}
    </>
  );
}
