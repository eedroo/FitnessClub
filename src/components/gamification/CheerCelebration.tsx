'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { markCheersSeen } from '@/actions/social';
import { Button } from '@/components/ui/Button';

const CONFETTI = 28;

/**
 * Pop-up de parabéns recebidos: quem mandou, quantos e o XP ganho, com confetes. Aparece uma vez (fechar marca-os
 * como vistos); nunca a meio de um treino, na retrospectiva nem na página de dar os parabéns.
 */
export function CheerCelebration({ cheers }: { cheers: { names: string[]; count: number; xp: number } }) {
  const t = useTranslations('social.cheer.received');
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (pathname === '/session' || pathname.startsWith('/insights') || pathname.startsWith('/cheer') || done) return;
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, [pathname, done]);

  const finish = () => {
    setDone(true);
    ref.current?.close();
    void markCheersSeen().catch(() => undefined);
  };
  const [first = '', ...rest] = cheers.names;

  return (
    <dialog ref={ref} className="mg-celebrate mg-cheer" onCancel={finish} aria-labelledby="cheer-received-title">
      <div className="mg-celebrate__confetti" aria-hidden="true">
        {Array.from({ length: CONFETTI }, (_, k) => (
          <span key={k} className={`mg-celebrate__bit mg-celebrate__bit--${k % 4}`} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 7) * 0.08}s` }} />
        ))}
      </div>
      <p className="mg-celebrate__kicker">{t('kicker')}</p>
      <span className="mg-cheer__big" aria-hidden="true">
        🎉
      </span>
      <h2 id="cheer-received-title" className="mg-celebrate__title">
        {rest.length ? t('titleMany', { name: first, n: rest.length }) : t('title', { name: first })}
      </h2>
      <p className="mg-celebrate__text">{t('text', { xp: cheers.xp })}</p>
      <div className="mg-celebrate__actions">
        <Button onClick={finish}>{t('close')}</Button>
      </div>
    </dialog>
  );
}
