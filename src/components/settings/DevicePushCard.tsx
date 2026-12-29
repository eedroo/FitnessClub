'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Bell, BellOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { InstallGuide } from '@/components/notifications/InstallGuide';
import { InstallButton } from '@/components/notifications/InstallButton';
import { isIos } from '@/lib/push/client';
import { usePushState } from '@/components/notifications/usePushState';

/**
 * R81 — Notificações › em cima, o estado deste dispositivo: ligadas; desligadas com «Ligar»; bloqueadas com a
 * explicação; no iPhone sem a app instalada, o guia. «Instalar a app» continua por baixo (Android e computador).
 */
export function DevicePushCard() {
  const t = useTranslations('settings.device');
  const { state, busy, enable } = usePushState();
  const [failed, setFailed] = useState(false);
  const ios = typeof navigator !== 'undefined' && isIos();
  const device = t(ios ? 'iphone' : 'this');
  const on = state === 'on';

  return (
    <section className="mg-set-device" aria-live="polite">
      <span className={on ? 'mg-set-device__icon mg-set-device__icon--on' : 'mg-set-device__icon'} aria-hidden="true">
        {on ? <Bell size={20} strokeWidth={1.75} /> : <BellOff size={20} strokeWidth={1.75} />}
      </span>
      <div className="mg-set-device__body">
        {state === 'loading' && <p className="mg-set-device__title">{t('checking')}</p>}
        {state === 'on' && (
          <>
            <p className="mg-set-device__title">{t('onTitle', { device })}</p>
            <p className="mg-set-device__text">{t(ios ? 'onTextIos' : 'onText')}</p>
          </>
        )}
        {state === 'off' && (
          <>
            <p className="mg-set-device__title">{t('offTitle', { device })}</p>
            <p className="mg-set-device__text">{t('offText')}</p>
            <div className="mg-set-device__actions">
              <Button
                loading={busy}
                loadingLabel={t('enabling')}
                onClick={async () => {
                  setFailed(!(await enable()));
                }}
              >
                {t('enable')}
              </Button>
            </div>
            {failed && (
              <p className="mg-form__status mg-form__status--error" role="status">
                {t('error')}
              </p>
            )}
          </>
        )}
        {state === 'denied' && (
          <>
            <p className="mg-set-device__title">{t('deniedTitle')}</p>
            <p className="mg-set-device__text">{t(ios ? 'deniedIos' : 'deniedText')}</p>
          </>
        )}
        {state === 'ios' && (
          <>
            <p className="mg-set-device__title">{t('iosTitle')}</p>
            <InstallGuide />
          </>
        )}
        {state === 'unsupported' && (
          <>
            <p className="mg-set-device__title">{t('unsupportedTitle')}</p>
            <p className="mg-set-device__text">{t('unsupportedText')}</p>
          </>
        )}
        <InstallButton />
      </div>
    </section>
  );
}
