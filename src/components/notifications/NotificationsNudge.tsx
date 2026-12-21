'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { currentSubscription, detectPushSupport, subscribePush } from '@/lib/push/client';
import { NUDGE_COOKIE, NUDGE_DAYS, PROMPT_DISMISS_COOKIE } from '@/lib/notifications/prompt';
import { InstallGuide } from './InstallGuide';

type Phase = 'hidden' | 'ask' | 'ios' | 'enabling' | 'done' | 'denied' | 'error';

/** Páginas onde nunca aparece por cima (treino a decorrer, fluxos do coach). */
const QUIET = ['/session', '/c/', '/anamnesis', '/coach-start'];

const hasCookie = (name: string) => document.cookie.split('; ').some((c) => c.startsWith(`${name}=`));
const snooze = () => {
  document.cookie = `${NUDGE_COOKIE}=1; max-age=${NUDGE_DAYS * 86_400}; path=/; samesite=lax`;
};

/**
 * Pedido para ativar as notificações neste dispositivo. Duas formas:
 * - `step` (arranque com coach, logo depois de instalar o app): um passo do fluxo; salta sozinho se já estiver ativo
 *   ou se o navegador não tiver notificações.
 * - folha (layout do app, ao abrir): para quem ainda não as tem ativas aqui; «Agora não» volta a perguntar daqui a
 *   `NUDGE_DAYS` dias. Bloqueadas no navegador, não insiste. No iPhone fora do app instalado, ensina a instalar.
 * A permissão do sistema só é pedida depois de tocar em «Ativar notificações».
 */
export function NotificationsNudge({ coachName = null, step }: { coachName?: string | null; step?: { onDone: () => void } }) {
  const t = useTranslations('notifications.nudge');
  const tp = useTranslations('notifications.prompt');
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<Phase>('hidden');
  const done = useRef(step?.onDone);
  done.current = step?.onDone;

  useEffect(() => {
    let cancelled = false;
    const support = detectPushSupport();
    if (step) {
      if (support !== 'supported') return void done.current?.();
      void currentSubscription().then((sub) => {
        if (cancelled) return;
        if (sub) done.current?.();
        else setPhase('ask');
      });
      return () => {
        cancelled = true;
      };
    }
    if (QUIET.some((p) => pathname.startsWith(p)) || hasCookie(NUDGE_COOKIE) || hasCookie(PROMPT_DISMISS_COOKIE)) return;
    if (support === 'ios-needs-install') return setPhase('ios');
    if (support !== 'supported') return;
    void currentSubscription().then((sub) => {
      if (!cancelled && !sub) setPhase('ask');
    });
    return () => {
      cancelled = true;
    };
    // Só ao abrir (o layout monta uma vez por visita).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!step && phase !== 'hidden' && d && !d.open) d.showModal();
  }, [phase, step]);

  const close = () => {
    ref.current?.close();
    setPhase('hidden');
  };
  const later = () => {
    snooze();
    if (step) return step.onDone();
    close();
  };
  const enable = async () => {
    setPhase('enabling');
    const ok = await subscribePush();
    if (!ok) return setPhase(typeof Notification !== 'undefined' && Notification.permission === 'denied' ? 'denied' : 'error');
    setPhase('done');
    window.setTimeout(() => (step ? done.current?.() : close()), 1400);
  };

  if (phase === 'hidden') return null;
  const content = (
    <div className="mg-notify-nudge">
      <MagicIcon name="bell" size="lg" decorative />
      <h2 id="notify-nudge-title" className="mg-body-welcome__title">
        {phase === 'ios' ? t('iosTitle') : t('title')}
      </h2>
      {phase === 'ios' ? <InstallGuide /> : <p className="mg-body-welcome__text">{coachName ? t('textCoach', { name: coachName }) : t('text')}</p>}
      <p className="mg-notify-nudge__status" role="status" aria-live="polite">
        {phase === 'done' && t('done')}
        {phase === 'denied' && tp('denied')}
        {phase === 'error' && tp('error')}
      </p>
      {phase !== 'done' && (
        <div className="mg-body-sheet__actions">
          {(phase === 'ask' || phase === 'enabling' || phase === 'error') && (
            <Button className="mg-btn--body" block onClick={enable} loading={phase === 'enabling'} loadingLabel={tp('enabling')}>
              {t('enable')}
            </Button>
          )}
          <Button variant="ghost" block onClick={phase === 'denied' && step ? step.onDone : later}>
            {phase === 'denied' && step ? t('continue') : t('later')}
          </Button>
        </div>
      )}
    </div>
  );
  if (step) return <section aria-live="polite">{content}</section>;
  return (
    <dialog ref={ref} className="mg-body-sheet" onCancel={later} aria-labelledby="notify-nudge-title">
      {content}
    </dialog>
  );
}
