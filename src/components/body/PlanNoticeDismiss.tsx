'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { dismissPlanNotice } from '@/actions/fitness';
import { Button } from '@/components/ui/Button';

/** «Entendido» do aviso do plano. */
export function PlanNoticeDismiss({ label }: { label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      loading={pending}
      onClick={() =>
        start(async () => {
          await dismissPlanNotice();
          router.refresh();
        })
      }
    >
      {label}
    </Button>
  );
}
