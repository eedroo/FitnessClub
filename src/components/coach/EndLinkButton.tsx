'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { endCoachLink } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** Terminar a ligação (aluno ou coach), com confirmação que explica o que acontece. */
export function EndLinkButton({ linkId, side, name }: { linkId: string; side: 'student' | 'coach'; name: string }) {
  const t = useTranslations('coach.end');
  const te = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Button
        variant="danger"
        loading={pending}
        onClick={() => {
          if (!window.confirm(t(`confirm.${side}`, { name }))) return;
          start(async () => {
            const res = await endCoachLink(linkId);
            if (!res.ok) return setError(te(res.error));
            router.refresh();
          });
        }}
      >
        {t('button')}
      </Button>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
