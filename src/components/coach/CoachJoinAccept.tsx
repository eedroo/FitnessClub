'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { acceptCoachSignup, dismissCoachSignup } from '@/actions/coach-signup';
import { Button } from '@/components/ui/Button';

/** Convite para coach: «Aceitar convite» (cria o perfil e mostra o pedido de verificação) ou «Agora não». */
export function CoachJoinAccept({ token }: { token: string }) {
  const t = useTranslations('coach.join.invite');
  const te = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-coach-join__actions">
      <Button
        className="mg-btn--body"
        loading={pending}
        onClick={() =>
          start(async () => {
            const res = await acceptCoachSignup(token);
            if (!res.ok) return setError(te(res.error));
            router.refresh();
          })
        }
      >
        {t('accept')}
      </Button>
      <Button
        variant="ghost"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await dismissCoachSignup();
            router.push('/');
          })
        }
      >
        {t('later')}
      </Button>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
