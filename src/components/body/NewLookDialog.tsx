'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Dumbbell, Palette, Sun, Timer } from 'lucide-react';
import { markReleaseSeen } from '@/actions/release';
import { Button } from '@/components/ui/Button';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { markNewLookClosed } from './AppTour';

/**
 * Novidades da 1.2, uma vez por conta, ao abrir o app: «ganhámos uma cara nova» (design system, Hoje, treino guiado,
 * descanso em ecrã inteiro). Fechar, de qualquer forma, marca como visto. Nunca durante um treino nem nos fluxos do coach.
 */
export function NewLookDialog() {
  const t = useTranslations('release.v12');
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (['/session', '/c/', '/anamnesis', '/coach-start'].some((p) => pathname.startsWith(p))) return;
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // Só ao abrir o app.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = () => {
    ref.current?.close();
    void markReleaseSeen();
    // O guia do Hoje, se ainda não foi visto, abre a seguir.
    markNewLookClosed();
  };

  const items = [
    { key: 'today', icon: Sun },
    { key: 'guided', icon: Dumbbell },
    { key: 'rest', icon: Timer },
    { key: 'look', icon: Palette },
  ] as const;

  return (
    <dialog ref={ref} className="mg-body-sheet mg-release" onCancel={done} aria-labelledby="new-look-title">
      <div className="mg-release__news">
        <MagicIcon name="sparkles" size="lg" decorative />
        <p className="mg-release__badge">{t('badge')}</p>
        <h2 id="new-look-title" className="mg-release__hero">
          {t('title')}
        </h2>
        <p className="mg-body-welcome__text">{t('text')}</p>
        <ul className="mg-release__list">
          {items.map(({ key, icon: Icon }) => (
            <li key={key} className="mg-release__item">
              <Icon size={20} aria-hidden="true" />
              <div>
                <strong>{t(`items.${key}.title`)}</strong>
                <span>{t(`items.${key}.text`)}</span>
              </div>
            </li>
          ))}
        </ul>
        <div className="mg-body-sheet__actions">
          <Button block onClick={done}>
            {t('cta')}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
