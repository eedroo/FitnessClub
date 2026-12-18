'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from '@/components/ui/Link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Activity, Camera, Ruler, Users } from 'lucide-react';
import { markReleaseSeen, saveBodyProfile } from '@/actions/release';
import { toBodyInput, type AnamnesisBodyValue } from '@/lib/coach/anamnesis-body';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { AnamnesisBody } from '@/components/coach/AnamnesisBody';

export interface ReleaseCoach {
  /** O módulo coach está aberto a esta pessoa (rollout). */
  visible: boolean;
  /** Nome do coach, se já tiver um. */
  coachName: string | null;
  /** É coach. */
  isCoach: boolean;
}

/**
 * Novidades da beta 1.1, uma vez por conta, ao abrir o app: o Módulo Coach e o novo Corpo; depois pede peso, altura,
 * idade e a meta (o ritmo só sem coach). «Agora não» também marca como visto. Nunca durante um treino nem nos
 * fluxos do coach.
 */
export function ReleaseDialog({ coach, consent, initialBody, lastKg }: { coach: ReleaseCoach; consent: boolean; initialBody: AnamnesisBodyValue; lastKg: string }) {
  const t = useTranslations('release');
  const te = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<'news' | 'body'>('news');
  const [allowed, setAllowed] = useState(consent);
  const [body, setBody] = useState(initialBody);
  const [kg, setKg] = useState(lastKg);
  const [rate, setRate] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (['/session', '/c/', '/anamnesis', '/coach-start'].some((p) => pathname.startsWith(p))) return;
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // Só ao abrir o app.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => ref.current?.close();
  const later = () => {
    close();
    void markReleaseSeen();
  };
  const save = () =>
    start(async () => {
      setError(null);
      const res = await saveBodyProfile({ ...toBodyInput(body), weightKg: kg, rate: coach.coachName ? null : rate });
      if (!res.ok) return setError(te(res.error));
      close();
      router.refresh();
    });

  const coachLine = coach.isCoach ? t('coach.isCoach') : coach.coachName ? t('coach.hasCoach', { name: coach.coachName }) : t('coach.noCoach');

  return (
    <dialog ref={ref} className="mg-body-sheet mg-release" onCancel={later} aria-labelledby="release-title">
      {step === 'news' ? (
        <div className="mg-release__news">
          <MagicIcon name="sparkles" size="lg" decorative />
          <p className="mg-release__badge">{t('badge')}</p>
          <h2 id="release-title" className="mg-body-sheet__title">
            {t('title')}
          </h2>
          <p className="mg-body-welcome__text">{t('text')}</p>
          <ul className="mg-release__list">
            {coach.visible && (
              <li className="mg-release__item mg-release__item--coach">
                <Users size={20} aria-hidden="true" />
                <div>
                  <strong>{t('items.coach.title')}</strong>
                  <span>{t('items.coach.text')}</span>
                  <span className="mg-release__coach">{coachLine}</span>
                  {!coach.isCoach && !coach.coachName && (
                    <Link href="/c" className="mg-btn mg-btn--ghost mg-release__cta" onClick={later}>
                      {t('coach.haveCode')}
                    </Link>
                  )}
                </div>
              </li>
            )}
            <li className="mg-release__item">
              <Ruler size={20} aria-hidden="true" />
              <div>
                <strong>{t('items.body.title')}</strong>
                <span>{t('items.body.text')}</span>
              </div>
            </li>
            <li className="mg-release__item">
              <Camera size={20} aria-hidden="true" />
              <div>
                <strong>{t('items.photos.title')}</strong>
                <span>{t('items.photos.text')}</span>
              </div>
            </li>
            <li className="mg-release__item">
              <Activity size={20} aria-hidden="true" />
              <div>
                <strong>{t('items.cardio.title')}</strong>
                <span>{t('items.cardio.text')}</span>
              </div>
            </li>
          </ul>
          <div className="mg-body-sheet__actions">
            <Button className="mg-btn--body" onClick={() => setStep('body')}>
              {t('next')}
            </Button>
            <Button variant="ghost" onClick={later}>
              {t('later')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mg-body-sheet__form">
          <h2 id="release-title" className="mg-body-sheet__title">
            {t('bodyTitle')}
          </h2>
          <p className="mg-body-welcome__text">{coach.coachName ? t('bodyTextCoach', { name: coach.coachName }) : t('bodyText')}</p>
          {allowed && (
            <label className="mg-activity-form__field">
              {t('weight')}
              <span className="mg-anamnesis-body__unit">
                <TextInput inputMode="decimal" value={kg} placeholder="72,5" maxLength={7} onChange={(e) => setKg(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))} />
                <span>kg</span>
              </span>
            </label>
          )}
          <AnamnesisBody
            value={body}
            onChange={(v) => {
              if (v.goal !== body.goal) setRate(null);
              setBody(v);
            }}
            allowed={allowed}
            onAllowed={() => setAllowed(true)}
            rate={coach.coachName ? undefined : { value: rate, onChange: setRate }}
            self
          />
          {coach.coachName && body.goal && body.goal !== 'MAINTAIN' && <p className="mg-coach-hint">{t('rateByCoach', { name: coach.coachName })}</p>}
          {error && (
            <p className="mg-form__status mg-form__status--error" role="alert">
              {error}
            </p>
          )}
          <div className="mg-body-sheet__actions">
            {allowed && (
              <Button className="mg-btn--body" loading={pending} onClick={save}>
                {t('save')}
              </Button>
            )}
            <Button variant="ghost" onClick={later}>
              {t('later')}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
