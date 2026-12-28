'use client';

import { useTranslations } from 'next-intl';
import { STUDENT_SCRIPT, STUDENT_START, STUDENT_STEPS, studentReducer, studentStepFor, type StudentDemoAction, type StudentDemoState } from '@/lib/coach/student-demo';
import { LiveDemo, type LiveDemoSpec } from './LiveDemo';
import { StudentDemoPhone } from './StudentDemoPhone';

const SPEC: LiveDemoSpec<StudentDemoState, StudentDemoAction> = {
  start: STUDENT_START,
  script: STUDENT_SCRIPT,
  reduce: studentReducer,
  steps: STUDENT_STEPS,
  stepFor: studentStepFor,
  done: (s) => s.finished && s.asked,
  write: (_field, text) => ({ type: 'write', text }),
};

/** Demonstração de um treino com coach (R67), no convite para o aluno, com o nome do coach. */
export function StudentLiveDemo({ coach }: { coach: string }) {
  const t = useTranslations('coach.studentLanding');
  return (
    <LiveDemo
      spec={SPEC}
      label={t('demo.phone')}
      text={(s, part) => t(`demo.s.${s}.${part}`, { name: coach })}
      written={{ question: t('phone.questionText') }}
      done={{ title: t('demo.doneTitle'), text: t('demo.doneText', { name: coach }) }}
      phone={(p) => <StudentDemoPhone coach={coach} {...p} />}
    />
  );
}
