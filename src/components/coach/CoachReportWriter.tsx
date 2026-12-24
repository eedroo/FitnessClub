'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { discardMonthlyReport, sendMonthlyReport, writeReport } from '@/actions/coach-reports';
import { Button } from '@/components/ui/Button';
import { CheckChip } from '@/components/ui/CheckChip';

/**
 * O coach escreve e envia ele mesmo o relatório da semana ou do mês (R34). Com `fromAi`, o texto vem do rascunho do
 * relatório do mês da IA e o envio usa-o (com as edições). No semanal, «perguntar os dias da próxima semana» é opcional.
 */
export function CoachReportWriter({ studentId, kind, initial = '', fromAi = false }: { studentId: string; kind: 'WEEKLY' | 'MONTHLY'; initial?: string; fromAi?: boolean }) {
  const t = useTranslations('coach.reports.writer');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [askDays, setAskDays] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const res = fromAi ? await sendMonthlyReport(studentId, text) : await writeReport(studentId, kind, text, askDays);
      if (!res.ok) return setError(te(res.error));
      setError(null);
      router.refresh();
    });
  return (
    <div className="mg-report-writer">
      <textarea
        className="mg-input mg-notes__input"
        rows={fromAi ? 6 : 4}
        maxLength={2000}
        value={text}
        placeholder={t(kind === 'WEEKLY' ? 'placeholderWeekly' : 'placeholderMonthly')}
        onChange={(e) => setText(e.target.value)}
        aria-label={t(kind === 'WEEKLY' ? 'labelWeekly' : 'labelMonthly')}
      />
      {kind === 'WEEKLY' && <CheckChip icon="calendar" label={t('askDays')} checked={askDays} onCheckedChange={setAskDays} />}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <Button className="mg-btn--body" loading={pending} disabled={!text.trim()} onClick={send}>
        {t('send')}
      </Button>
      {/* R56: o rascunho do mês também se descarta (sai de «Por tratar», como o da semana). */}
      {fromAi && (
        <Button
          variant="ghost"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await discardMonthlyReport(studentId);
              if (!res.ok) return setError(te(res.error));
              router.refresh();
            })
          }
        >
          {t('discard')}
        </Button>
      )}
    </div>
  );
}
