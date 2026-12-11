'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { saveCoachNotes } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** Notas privadas do coach sobre o aluno (o aluno nunca as vê). */
export function CoachNotesForm({ studentId, initial }: { studentId: string; initial: string | null }) {
  const t = useTranslations('coach.student.notes');
  const [text, setText] = useState(initial ?? '');
  const [saved, setSaved] = useState(true);
  const [pending, start] = useTransition();
  return (
    <div className="mg-coach-notes">
      <textarea
        className="mg-input mg-notes__input"
        rows={4}
        maxLength={4000}
        value={text}
        placeholder={t('placeholder')}
        onChange={(e) => {
          setText(e.target.value);
          setSaved(false);
        }}
      />
      <Button
        variant="ghost"
        loading={pending}
        disabled={saved}
        onClick={() =>
          start(async () => {
            const res = await saveCoachNotes(studentId, text);
            setSaved(res.ok);
          })
        }
      >
        {saved ? t('saved') : t('save')}
      </Button>
    </div>
  );
}
