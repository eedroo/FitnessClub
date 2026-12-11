import { getLocale, getTranslations } from 'next-intl/server';
import type { TicketEntry } from '@/lib/coach/tickets';
import { formatInstant } from '@/lib/dates';
import { isAppLocale } from '@/i18n/locales';

/** Pergunta e respostas de um chamado (fotos e vídeos por links privados que expiram). */
export async function TicketThread({ entries, studentName, coachName, tz }: { entries: TicketEntry[]; studentName: string; coachName: string; tz: string }) {
  const [t, raw] = await Promise.all([getTranslations('coach.tickets'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  return (
    <ol className="mg-chat__list">
      {entries.map((e) => (
        <li key={e.id} className={e.mine ? 'mg-chat__msg mg-chat__msg--mine' : 'mg-chat__msg'}>
          <span className="mg-chat__meta">
            {e.byCoach ? coachName : studentName} · {formatInstant(e.createdAt, tz, locale, 'date')}
          </span>
          {e.media &&
            (e.media.video ? (
              <video src={e.media.url} controls playsInline preload="metadata" className="mg-chat__photo" aria-label={t('video')} />
            ) : (
              <a href={e.media.url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- link privado assinado */}
                <img src={e.media.url} alt={t('photo')} className="mg-chat__photo" loading="lazy" />
              </a>
            ))}
          {e.text && <p className="mg-chat__text">{e.text}</p>}
        </li>
      ))}
    </ol>
  );
}
