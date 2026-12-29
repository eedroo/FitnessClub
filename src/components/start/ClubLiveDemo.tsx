'use client';

import { useTranslations } from 'next-intl';
import { CLUB_SCRIPT, CLUB_START, CLUB_STEPS, clubReducer, clubStepFor, type ClubDemoAction, type ClubDemoState } from '@/lib/home/club-demo';
import { LiveDemo, type LiveDemoSpec } from '@/components/coach/landing/LiveDemo';
import { ClubDemoPhone } from './ClubDemoPhone';

const SPEC: LiveDemoSpec<ClubDemoState, ClubDemoAction> = {
  start: CLUB_START,
  script: CLUB_SCRIPT,
  reduce: clubReducer,
  steps: CLUB_STEPS,
  stepFor: clubStepFor,
  done: (s) => s.shared && s.going,
  write: () => ({ type: 'go', screen: 'today' }), // o guião não escreve em nenhum campo
};

/** Demonstração ao vivo da home (R80): um treino e o que ele move no clube. */
export function ClubLiveDemo() {
  const t = useTranslations('landing.demo');
  return (
    <LiveDemo
      spec={SPEC}
      label={t('phone')}
      text={(s, part) => t(`s.${s}.${part}`)}
      written={{}}
      done={{ title: t('doneTitle'), text: t('doneText') }}
      phone={(p) => <ClubDemoPhone {...p} />}
    />
  );
}
