'use client';

import { useTransition } from 'react';
import { markModerationSeen } from '@/actions/social';
import { Button } from '@/components/ui/Button';

/** R85 — «Entendi» no aviso de conteúdo escondido. */
export function ModerationSeenButton({ label }: { label: string }) {
  const [pending, start] = useTransition();
  return (
    <Button variant="subtle" loading={pending} onClick={() => start(async () => void (await markModerationSeen()))}>
      {label}
    </Button>
  );
}
