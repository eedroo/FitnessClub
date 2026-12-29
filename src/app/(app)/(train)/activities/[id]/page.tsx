import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Share2, Sparkles, Triangle } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { todayInTz } from '@/lib/dates';
import { intlLocale } from '@/i18n/locales';
import { getActivityForm, getActivityView } from '@/lib/activities/queries';
import { activityPace, compareActivity, type Delta } from '@/lib/activities/compare';
import { ACTIVITY_XP_CAP, sessionXp } from '@/lib/gamification/xp';
import { BodyHeader } from '@/components/body/BodyHeader';
import { ActivityForm } from '@/components/activities/ActivityForm';
import { ActivityIcon } from '@/components/activities/ActivityIcon';
import { ActivityMenu } from '@/components/activities/ActivityMenu';
import { formatDurationShort } from '@/lib/activities/format';
import Link from '@/components/ui/Link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('activities');
  return { title: t('edit') };
}

/**
 * R78 — Atividade aberta: tempo, distância, ritmo e esforço (só os que existem), cada um comparado com a última
 * anterior do mesmo tipo; o XP que deu, as notas e «Partilhar no Feed». O formulário fica em «Editar» (`?edit=1`), no
 * «…», com «Partilhar» e «Apagar».
 */
export default async function ActivityPage({ params, searchParams }: { params: { id: string }; searchParams: { edit?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, tf, user] = await Promise.all([
    getTranslations('activities'),
    getTranslations('fitness'),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  const tz = user?.timezone ?? 'Europe/Lisbon';
  const id = params.id.slice(0, 191);

  if (searchParams.edit === '1') {
    const form = await getActivityForm(userId, id, tz);
    if (!form) notFound();
    return (
      <>
        <BodyHeader title={t('editTitle')} backHref={`/activities/${form.id}`} backLabel={t(`types.${form.type}`)} />
        <div className="mg-body-shell__main">
          <ActivityForm today={todayInTz(tz)} initial={form} />
        </div>
      </>
    );
  }

  const a = await getActivityView(userId, id, tz);
  if (!a) notFound();
  const num1 = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const num2 = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const cmp = compareActivity(a, a.prev);
  const pace = activityPace(a);
  const min = Math.round(a.durationSec / 60);
  const xp = sessionXp({ sets: 0, prs: 0, activityMinutes: a.durationSec / 60 });
  const longDay = (d: string) => new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  const day = longDay(a.date).charAt(0).toUpperCase() + longDay(a.date).slice(1);
  const paceText = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const durText = (sec: number) => (sec >= 60 ? formatDurationShort(Math.round(sec / 60), t) : t('durationSec', { n: sec }));

  // Uma linha por número: «a mais» a azul (com ▲), «a menos»/«mais lento» e «igual» a cinzento; nunca a vermelho.
  const line = (d: Delta | null | undefined, up: string, down: string, upIsGood = true) => {
    if (!d) return null;
    if (d.trend === 'same') return <span className="mg-act-stat__delta">{t('same')}</span>;
    const good = d.trend === 'more' ? upIsGood : !upIsGood;
    return (
      <span className={good ? 'mg-act-stat__delta mg-act-stat__delta--up' : 'mg-act-stat__delta'}>
        {good && <Triangle size={9} fill="currentColor" className="mg-act-stat__arrow" aria-hidden="true" />}
        {d.trend === 'more' ? up : down}
      </span>
    );
  };
  const pct = (d: Delta) => (d.pct != null ? ` (${num1.format(d.pct)} %)` : '');
  const stats = [
    {
      key: 'time',
      label: t('timeLabel'),
      value: min >= 60 ? formatDurationShort(min, t) : String(min),
      unit: min >= 60 ? '' : t('minUnit'),
      delta: cmp?.time ? line(cmp.time, t('more', { v: durText(cmp.time.diff) + pct(cmp.time) }), t('less', { v: durText(cmp.time.diff) + pct(cmp.time) })) : null,
    },
    a.distanceMeters != null && {
      key: 'distance',
      label: t('distanceLabel'),
      value: num2.format(a.distanceMeters / 1000),
      unit: t('kmUnit'),
      delta: cmp?.distance ? line(cmp.distance, t('more', { v: `${num2.format(cmp.distance.diff / 1000)} ${t('kmUnit')}${pct(cmp.distance)}` }), t('less', { v: `${num2.format(cmp.distance.diff / 1000)} ${t('kmUnit')}${pct(cmp.distance)}` })) : null,
    },
    pace && {
      key: 'pace',
      label: t('paceLabel'),
      value: pace.kind === 'kmh' ? num1.format(pace.kmh) : paceText(pace.secPerKm),
      unit: pace.kind === 'kmh' ? t('kmhUnit') : t('perKmUnit'),
      delta: cmp?.pace
        ? cmp.pace.trend === 'same'
          ? line(cmp.pace, '', '')
          : (() => {
              const v = cmp.pace.kind === 'kmh' ? `${num1.format(cmp.pace.diff)} ${t('kmhUnit')}` : durText(cmp.pace.diff);
              return cmp.pace.faster ? line({ ...cmp.pace, trend: 'more' }, t('faster', { v }), '') : line({ ...cmp.pace, trend: 'less' }, '', t('slower', { v }));
            })()
        : null,
    },
    a.effort != null && {
      key: 'effort',
      label: t('effort'),
      value: String(a.effort),
      unit: t('ofTen'),
      delta: cmp?.effort ? <span className="mg-act-stat__delta">{cmp.effort.trend === 'same' ? t('same') : cmp.effort.trend === 'more' ? `+${cmp.effort.diff}` : `−${cmp.effort.diff}`}</span> : null,
    },
  ].filter(Boolean) as { key: string; label: string; value: string; unit: string; delta: React.ReactNode }[];

  return (
    <>
      <BodyHeader title={t(`types.${a.type}`)} backHref="/sessions" backLabel={tf('nav.sessions')} actions={<ActivityMenu id={a.id} />} />
      <div className="mg-body-shell__main mg-act-view">
        <div className="mg-act-view__hero">
          <ActivityIcon type={a.type} size={26} />
          <p className="mg-act-view__when">{t('when', { day, time: a.time })}</p>
        </div>
        <ul className="mg-act-stats">
          {stats.map((s) => (
            <li key={s.key} className="mg-act-stat">
              <span className="mg-act-stat__label">{s.label}</span>
              <span className="mg-act-stat__value">
                {s.value}
                {s.unit && <small> {s.unit}</small>}
              </span>
              {s.delta}
            </li>
          ))}
        </ul>
        <p className="mg-act-view__compared">{a.prev ? t('comparedWith', { date: longDay(a.prev.date) }) : t('firstTime')}</p>
        <div className="mg-activity-card mg-act-view__xp">
          <Sparkles size={22} aria-hidden="true" />
          <span>
            <strong>{t('xpEarned', { n: xp })}</strong>
            <span className="mg-act-view__xp-hint">{t('xpHint', { cap: ACTIVITY_XP_CAP })}</span>
          </span>
        </div>
        {a.notes && (
          <section className="mg-activity-card" aria-labelledby="mg-act-notes">
            <h2 id="mg-act-notes" className="mg-activity-card__title">
              {t('notes')}
            </h2>
            <p className="mg-act-view__notes">{a.notes}</p>
          </section>
        )}
        <Link href={`/feed/new?share=activity:${a.id}`} className="mg-btn mg-btn--subtle mg-btn--block mg-act-view__share">
          <Share2 size={18} aria-hidden="true" /> {t('share')}
        </Link>
      </div>
    </>
  );
}
