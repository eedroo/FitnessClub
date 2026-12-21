'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CircleCheck, Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { isIos, isStandalone } from '@/lib/push/client';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'ios' | 'android' | 'desktop';
const STEPS = [0, 1, 2] as const;
const STEP_MS = 3400;

/**
 * Arranque com coach, conta nova: ensina a pôr o app na tela de início antes da anamnese. Um telemóvel desenhado em
 * código mostra os três passos da plataforma (iPhone: Compartilhar → «Adicionar à Tela de Início»; Android: menu ⋮ →
 * «Instalar app»; computador: ícone de instalar), em ciclo; tocar num passo fixa-o. Com o `beforeinstallprompt`
 * (Android/Chrome), «Instalar o app» abre o pedido do sistema. Aberto já como app (standalone), segue logo.
 * «Continuar no navegador» fica discreto, para quem não consegue instalar (ex.: navegador dentro de outro app).
 */
export function AppInstallGuide({ coachName, onDone }: { coachName: string; onDone: () => void }) {
  const t = useTranslations('coach.install');
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [inApp, setInApp] = useState(false);
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (isStandalone()) return done.current();
    const ua = navigator.userAgent;
    setPlatform(isIos() ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop');
    setInApp(/FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(ua));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setPrompt(null);
      setInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!auto || installed) return;
    const id = window.setTimeout(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => window.clearTimeout(id);
  }, [step, auto, installed]);

  if (!platform) return null;
  const Menu = platform === 'ios' ? Share : platform === 'android' ? EllipsisVertical : Download;
  return (
    <section className="mg-app-install" aria-live="polite">
      <h2 className="mg-body-welcome__title">{t('title')}</h2>
      <p className="mg-body-welcome__text">{t('text', { name: coachName })}</p>

      {installed ? (
        <div className="mg-app-install__done">
          <CircleCheck size={40} strokeWidth={1.75} aria-hidden="true" />
          <p>{t('installed')}</p>
        </div>
      ) : (
        <>
          {inApp && (
            <p className="mg-coach-status mg-coach-status--pending" role="note">
              {t('inApp')}
            </p>
          )}
          <div className={`mg-app-install__phone mg-app-install__phone--${platform}`} aria-hidden="true">
            {step < 2 ? (
              <div className="mg-app-install__screen" key={step}>
                {platform !== 'ios' && (
                  <span className="mg-app-install__bar">
                    <span className="mg-app-install__url">fitnessclub</span>
                    <span className={step === 0 ? 'mg-app-install__tap mg-app-install__tap--now' : 'mg-app-install__tap'}>
                      <Menu size={14} />
                    </span>
                  </span>
                )}
                <span className="mg-app-install__page">
                  <span />
                  <span />
                  <span />
                </span>
                {platform === 'ios' && (
                  <span className="mg-app-install__bar mg-app-install__bar--bottom">
                    <span className={step === 0 ? 'mg-app-install__tap mg-app-install__tap--now' : 'mg-app-install__tap'}>
                      <Menu size={14} />
                    </span>
                  </span>
                )}
                {step === 1 && (
                  <span className={`mg-app-install__sheet mg-app-install__sheet--${platform}`}>
                    <span className="mg-app-install__row" />
                    <span className="mg-app-install__row mg-app-install__row--hit">
                      <SquarePlus size={14} /> {t(`${platform}.add`)}
                    </span>
                    <span className="mg-app-install__row" />
                  </span>
                )}
              </div>
            ) : (
              <div className="mg-app-install__home" key="home">
                {Array.from({ length: 7 }, (_, n) => (
                  <span key={n} className="mg-app-install__icon" />
                ))}
                <span className="mg-app-install__app">
                  {/* eslint-disable-next-line @next/next/no-img-element -- ícone do app, estático e pequeno */}
                  <img src="/icons/icon-192.png" alt="" width={36} height={36} />
                  <small>FitnessClub</small>
                </span>
              </div>
            )}
          </div>
          <ol className="mg-app-install__steps">
            {STEPS.map((n) => (
              <li key={n}>
                <button
                  type="button"
                  className={n === step ? 'mg-app-install__step mg-app-install__step--now' : 'mg-app-install__step'}
                  aria-current={n === step ? 'step' : undefined}
                  onClick={() => {
                    setAuto(false);
                    setStep(n);
                  }}
                >
                  <span className="mg-app-install__num">{n + 1}</span>
                  {t(`${platform}.step${n + 1}`)}
                </button>
              </li>
            ))}
          </ol>
          {platform === 'ios' && <p className="mg-coach-hint">{t('iosLogin')}</p>}
          {prompt && (
            <Button
              block
              onClick={async () => {
                await prompt.prompt();
                const choice = await prompt.userChoice.catch(() => null);
                setPrompt(null);
                if (choice?.outcome === 'accepted') setInstalled(true);
              }}
            >
              {t('button')}
            </Button>
          )}
        </>
      )}
      <button type="button" className="mg-app-install__skip" onClick={onDone}>
        {t('skip')}
      </button>
    </section>
  );
}
