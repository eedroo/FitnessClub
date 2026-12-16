'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { createPost } from '@/actions/social';
import { removeWeightPhoto } from '@/actions/body';
import { suggestComparison } from '@/actions/coach';
import { renderComparison } from '@/lib/body/compare-image';
import { uploadPhoto } from '@/lib/media/upload';
import { formatDayMonth, toDbDate, type DateISO } from '@/lib/dates';
import { formatDeltaKg, formatGramsAsKg } from '@/lib/weight';
import { intlLocale, isAppLocale } from '@/i18n/locales';
import { Button } from '@/components/ui/Button';
import { CheckChip } from '@/components/ui/CheckChip';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

export interface ComparePhotoItem {
  date: DateISO;
  grams: number;
  url: string;
}

/**
 * Fotos de acompanhamento: grelha dos registos de peso com foto; tocar em duas põe-nas lado a lado (a mais antiga à
 * esquerda), com o peso e a diferença. O próprio publica a comparação na comunidade (vira a foto da publicação e, dali,
 * o Story); o coach envia-a ao aluno, que decide se publica.
 */
export function ProgressCompare({
  photos,
  mode,
  userId,
  studentId,
  initial = [],
}: {
  photos: ComparePhotoItem[];
  mode: 'self' | 'coach';
  userId: string;
  studentId?: string;
  initial?: string[];
}) {
  const t = useTranslations('body.photos');
  const te = useTranslations();
  const tc = useTranslations('common');
  const raw = useLocale();
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const num = intlLocale(locale);
  const router = useRouter();
  const [picked, setPicked] = useState<DateISO[]>(() => initial.filter((d) => photos.some((p) => p.date === d)).slice(0, 2));
  const [showWeight, setShowWeight] = useState(true);
  const [visibility, setVisibility] = useState<'FRIENDS' | 'PUBLIC'>('FRIENDS');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  if (!photos.length) return <p className="mg-coach-hint">{mode === 'self' ? t('emptySelf') : t('emptyCoach')}</p>;

  const toggle = (d: DateISO) => {
    setMsg(null);
    setPicked((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].slice(-2)));
  };
  const pair = picked.length === 2 ? [...picked].sort().map((d) => photos.find((p) => p.date === d)!) : null;
  const kg = (g: number) => t('kg', { kg: formatGramsAsKg(g, num) });
  const days = pair ? Math.round((toDbDate(pair[1]!.date).getTime() - toDbDate(pair[0]!.date).getTime()) / 86_400_000) : 0;
  const footer = pair ? (showWeight ? t('footer', { delta: formatDeltaKg(pair[1]!.grams - pair[0]!.grams, num), days }) : t('footerDays', { days })) : '';

  const publish = () =>
    start(async () => {
      if (!pair) return;
      try {
        const [a, b] = pair as [ComparePhotoItem, ComparePhotoItem];
        const blob = await renderComparison(
          { url: a.url, label: formatDayMonth(a.date, locale), sub: showWeight ? kg(a.grams) : null },
          { url: b.url, label: formatDayMonth(b.date, locale), sub: showWeight ? kg(b.grams) : null },
          footer,
          tc('appName'),
        );
        const url = await uploadPhoto(blob, 'posts', userId);
        const res = await createPost({ text: text.trim(), visibility, images: [url] });
        if (!res.ok) return setMsg({ ok: false, text: te(res.error) });
        router.push(`/p/${res.data.id}`);
      } catch {
        setMsg({ ok: false, text: t('publishFailed') });
      }
    });

  const send = () =>
    start(async () => {
      if (!pair || !studentId) return;
      const res = await suggestComparison(studentId, pair[0]!.date, pair[1]!.date);
      setMsg(res.ok ? { ok: true, text: t('sent') } : { ok: false, text: te(res.error) });
    });

  return (
    <div className="mg-progress">
      {pair ? (
        <section className="mg-progress__pair" aria-label={t('pairLabel')}>
          {pair.map((p, i) => (
            <figure key={p.date} className="mg-progress__side">
              {/* eslint-disable-next-line @next/next/no-img-element -- link privado assinado, servido pela rota de média */}
              <img src={p.url} alt={t('photoAlt', { date: formatDayMonth(p.date, locale) })} className="mg-progress__img" />
              <figcaption className="mg-progress__caption">
                <span className="mg-progress__when">{i === 0 ? t('before') : t('after')} · {formatDayMonth(p.date, locale)}</span>
                {(mode === 'coach' || showWeight) && <strong className="mg-progress__kg">{kg(p.grams)}</strong>}
              </figcaption>
            </figure>
          ))}
          <p className="mg-progress__footer">{mode === 'coach' ? t('footer', { delta: formatDeltaKg(pair[1]!.grams - pair[0]!.grams, num), days }) : footer}</p>
        </section>
      ) : (
        <p className="mg-coach-hint">{t('pickHint')}</p>
      )}

      {pair && mode === 'self' && (
        <div className="mg-progress__publish">
          <CheckChip icon="scale" label={t('showWeight')} checked={showWeight} onCheckedChange={setShowWeight} />
          <SegmentedControl
            name="compare-visibility"
            legend={t('visibility')}
            options={[
              { value: 'FRIENDS', label: t('friends') },
              { value: 'PUBLIC', label: t('public') },
            ]}
            value={visibility}
            onChange={setVisibility}
          />
          <textarea className="mg-input mg-notes__input" rows={2} maxLength={500} value={text} placeholder={t('textPlaceholder')} onChange={(e) => setText(e.target.value)} aria-label={t('textLabel')} />
          <Button className="mg-btn--body" loading={pending} onClick={publish}>
            {t('publish')}
          </Button>
          <p className="mg-coach-hint">{t('publishHint')}</p>
        </div>
      )}
      {picked.length === 1 && mode === 'self' && (
        <Button
          variant="ghost"
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await removeWeightPhoto(picked[0]!);
              if (!res.ok) return setMsg({ ok: false, text: te(res.error) });
              setPicked([]);
              router.refresh();
            })
          }
        >
          {t('remove')}
        </Button>
      )}
      {pair && mode === 'coach' && (
        <Button variant="subtle" loading={pending} onClick={send}>
          {t('send')}
        </Button>
      )}
      {msg && (
        <p className={msg.ok ? 'mg-form__status mg-form__status--ok' : 'mg-form__status mg-form__status--error'} role={msg.ok ? 'status' : 'alert'}>
          {msg.text}
        </p>
      )}

      <ul className="mg-progress__grid" aria-label={t('gridLabel')}>
        {[...photos].reverse().map((p) => {
          const n = picked.indexOf(p.date);
          return (
            <li key={p.date}>
              <button type="button" className={n >= 0 ? 'mg-progress__thumb mg-progress__thumb--on' : 'mg-progress__thumb'} aria-pressed={n >= 0} onClick={() => toggle(p.date)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- link privado assinado */}
                <img src={p.url} alt="" loading="lazy" className="mg-progress__img" />
                <span className="mg-progress__thumb-meta">
                  {formatDayMonth(p.date, locale)} · {kg(p.grams)}
                </span>
                {n >= 0 && <span className="mg-progress__badge">{n + 1}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
