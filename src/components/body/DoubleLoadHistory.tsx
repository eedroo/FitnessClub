'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { doubleDumbbellHistory } from '@/actions/fitness';
import { Button } from '@/components/ui/Button';

/**
 * "Dobrar os registros antigos" (em "Detalhes e ações", só exercícios com dois halteres): para quem registou o peso
 * de um halter em vez da soma dos dois. Uma vez por exercício; depois mostra só o aviso de que já foi feito.
 */
export function DoubleLoadHistory({ exerciseId, done, openEvent }: { exerciseId: string; done: boolean; /** R73: pedido pelo menu «…»; só aparece a mensagem do resultado. */ openEvent?: string }) {
  const t = useTranslations('fitness.doubleLoad');
  const te = useTranslations();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(done && !openEvent ? t('done') : null);
  const run = async () => {
    if (!window.confirm(t('sure'))) return;
    setBusy(true);
    const res = await doubleDumbbellHistory(exerciseId);
    setBusy(false);
    if (!res.ok) return setMsg(te(res.error));
    setMsg(t('doneNow', { n: res.data.sets }));
    router.refresh();
  };
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    if (!openEvent) return;
    const go = () => void runRef.current();
    window.addEventListener(openEvent, go);
    return () => window.removeEventListener(openEvent, go);
  }, [openEvent]);
  if (msg) return <p className="mg-form__status" role="status">{msg}</p>;
  if (openEvent) return null;
  return (
    <div className="mg-form">
      <Button variant="ghost" loading={busy} onClick={run}>
        {t('button')}
      </Button>
      <p className="mg-form__status">{t('hint')}</p>
    </div>
  );
}
