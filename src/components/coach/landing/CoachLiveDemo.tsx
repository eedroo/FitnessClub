'use client';

import { useTranslations } from 'next-intl';
import { DEMO_SCRIPT, DEMO_START, DEMO_STEPS, demoLeft, demoReducer, demoStepFor, type DemoAction, type DemoField, type DemoState } from '@/lib/coach/landing-demo';
import { DemoPhone } from './DemoPhone';
import { LiveDemo, type LiveDemoSpec } from './LiveDemo';

const SPEC: LiveDemoSpec<DemoState, DemoAction> = {
  start: DEMO_START,
  script: DEMO_SCRIPT,
  reduce: demoReducer,
  steps: DEMO_STEPS,
  stepFor: demoStepFor,
  done: (s) => demoLeft(s) === 0,
  write: (field, text) => ({ type: 'write', field: field as DemoField, text }),
};

/** Demonstração do modo coach (R66), no convite para coach. `name`: a pessoa convidada, se o link tiver nome (R67). */
export function CoachLiveDemo({ name }: { name: string | null }) {
  const t = useTranslations('coach.landing.demo');
  const tp = useTranslations('coach.landing.phone');
  return (
    <LiveDemo
      spec={SPEC}
      label={t('phone')}
      text={(s, part) => t(`s.${s}.${part}`)}
      written={{ comment: tp('commentText'), reply: tp('qReply') }}
      done={{ title: name ? t('doneTitleName', { name }) : t('doneTitle'), text: t('doneText') }}
      phone={(p) => <DemoPhone {...p} />}
    />
  );
}
