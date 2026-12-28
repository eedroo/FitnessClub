'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Layers, PenLine } from 'lucide-react';
import Link from '@/components/ui/Link';
import { copyTemplate, createProgram } from '@/actions/fitness';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { PremiumRequest } from '@/components/premium/PremiumRequest';
import { directStep, type NewProgramOption } from '@/lib/fitness/new-program';

type Kind = 'STRENGTH' | 'STRETCH' | 'MIXED';
type Step = 'choose' | 'scratch' | 'template';

export const NEW_PROGRAM_EVENT = 'mg:new-program';

interface Props {
  options: NewProgramOption[];
  templates: { id: string; name: string; description: string; workouts: number }[];
  /** «Criar com IA» (só se o admin a ligou aos utilizadores): as condições de antes. */
  ai?: { feature: boolean; available: boolean; premiumRequested?: boolean };
  subtle?: boolean;
}

/**
 * R74 — «Novo programa» numa folha por cima de Treinos (o botão, o «+» e o estado vazio abrem-na; `#novo-programa`
 * também). «Começar do zero» (nome, descrição, tipo; abre o programa vazio), «Usar um modelo» (nome, descrição e
 * treinos; cria uma cópia) e, se o admin ligou a IA, «Criar com IA». Com uma só forma, abre-a logo.
 */
export function ProgramStartSheet({ options, templates, ai, subtle = false }: Props) {
  const t = useTranslations('fitness.programs');
  const tn = useTranslations('fitness.newProgram');
  const te = useTranslations();
  const router = useRouter();
  const first: Step = (directStep(options) as Step | null) ?? 'choose';
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(first);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<Kind>('STRENGTH');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const show = () => {
    setStep(first);
    setError(null);
    setOpen(true);
  };
  // `#novo-programa` (links antigos, o tour) e o evento do «+» e do estado vazio abrem a mesma folha.
  useEffect(() => {
    const openSheet = () => {
      setStep(first);
      setError(null);
      setOpen(true);
    };
    const fromHash = () => window.location.hash === '#novo-programa' && openSheet();
    fromHash();
    window.addEventListener('hashchange', fromHash);
    window.addEventListener(NEW_PROGRAM_EVENT, openSheet);
    return () => {
      window.removeEventListener('hashchange', fromHash);
      window.removeEventListener(NEW_PROGRAM_EVENT, openSheet);
    };
  }, [first]);
  const close = () => {
    setOpen(false);
    if (window.location.hash === '#novo-programa') window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  };

  const create = () =>
    start(async () => {
      const res = await createProgram({ name, description, kind });
      if (!res.ok) return setError(te(res.error));
      router.push(`/programs/${res.data.id}`);
    });
  const applyTemplate = (id: string) =>
    start(async () => {
      const res = await copyTemplate(id);
      if (!res.ok) return setError(te(res.error));
      router.push(`/programs/${res.data.id}`);
    });

  const back =
    step !== 'choose' && first === 'choose' ? (
      <button type="button" className="mg-new-program__back" onClick={() => setStep('choose')}>
        <ChevronLeft size={18} aria-hidden="true" /> {tn('back')}
      </button>
    ) : null;

  return (
    <>
      <Button id="novo-programa" className={subtle ? 'mg-program-new' : 'mg-btn--body'} variant={subtle ? 'subtle' : 'primary'} onClick={show} data-tour="new-program">
        {t('new')}
      </Button>
      <BottomSheet
        open={open}
        onClose={close}
        title={step === 'scratch' ? tn('scratch') : step === 'template' ? tn('template') : t('new')}
        footer={
          step === 'scratch' ? (
            <Button className="mg-btn--primary mg-btn--block" loading={pending} disabled={!name.trim()} onClick={create}>
              {tn('create')}
            </Button>
          ) : undefined
        }
      >
        <div className="mg-new-program">
          {back}
          {step === 'choose' && (
            <div className="mg-tools">
              <button type="button" className="mg-tools__row" onClick={() => setStep('scratch')}>
                <span className="mg-tools__icon" aria-hidden="true">
                  <PenLine size={20} strokeWidth={1.75} />
                </span>
                <span className="mg-tools__text">
                  <span className="mg-tools__title">{tn('scratch')}</span>
                  <span className="mg-tools__hint">{tn('scratchHint')}</span>
                </span>
                <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
              </button>
              {options.includes('template') && (
                <button type="button" className="mg-tools__row" onClick={() => setStep('template')}>
                  <span className="mg-tools__icon" aria-hidden="true">
                    <Layers size={20} strokeWidth={1.75} />
                  </span>
                  <span className="mg-tools__text">
                    <span className="mg-tools__title">{tn('template')}</span>
                    <span className="mg-tools__hint">{tn('templateHint', { n: templates.length })}</span>
                  </span>
                  <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
                </button>
              )}
              {options.includes('ai') && ai && (
                <>
                  {ai.available ? (
                    <Link href="/ai/new" className="mg-tools__row">
                      <span className="mg-tools__icon" aria-hidden="true">
                        <MagicIcon name="sparkles" size="sm" decorative />
                      </span>
                      <span className="mg-tools__text">
                        <span className="mg-tools__title">{t('withAi')}</span>
                        <span className="mg-tools__hint">{t('withAiText')}</span>
                      </span>
                      <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
                    </Link>
                  ) : (
                    <div className="mg-tools__row" aria-disabled="true">
                      <span className="mg-tools__icon" aria-hidden="true">
                        <MagicIcon name="sparkles" size="sm" decorative />
                      </span>
                      <span className="mg-tools__text">
                        <span className="mg-tools__title">{t('withAi')}</span>
                        <span className="mg-tools__hint">{ai.feature ? t('withAiUnavailable') : t('withAiPremium')}</span>
                      </span>
                      {!ai.feature && <span className="mg-ai-card__badge">{te('ai.program.premiumBadge')}</span>}
                    </div>
                  )}
                  {!ai.feature && <PremiumRequest requested={!!ai.premiumRequested} />}
                </>
              )}
            </div>
          )}
          {step === 'scratch' && (
            <form
              className="mg-new-program__form"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) create();
              }}
            >
              <label className="mg-ex-form__field">
                <span className="mg-ex-form__label">{t('name')}</span>
                <TextInput value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} autoFocus />
              </label>
              <label className="mg-ex-form__field">
                <span className="mg-ex-form__label">{t('description')}</span>
                <TextInput value={description} maxLength={280} onChange={(e) => setDescription(e.target.value)} />
              </label>
              <SegmentedControl<Kind> name="program-kind" legend={t('kind')} value={kind} onChange={setKind} options={(['STRENGTH', 'STRETCH', 'MIXED'] as const).map((k) => ({ value: k, label: t(`kinds.${k}`) }))} />
            </form>
          )}
          {step === 'template' && (
            <ul className="mg-tools mg-new-program__templates">
              {templates.map((tpl) => (
                <li key={tpl.id}>
                  <button type="button" className="mg-tools__row" disabled={pending} onClick={() => applyTemplate(tpl.id)}>
                    <span className="mg-tools__text">
                      <span className="mg-tools__title">{tpl.name}</span>
                      <span className="mg-tools__hint">
                        {t('workoutsCount', { n: tpl.workouts })} · {tpl.description}
                      </span>
                    </span>
                    <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && (
            <p className="mg-set-input__error" role="alert">
              {error}
            </p>
          )}
        </div>
      </BottomSheet>
    </>
  );
}
