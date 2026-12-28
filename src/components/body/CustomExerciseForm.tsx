'use client';

import { leaveDeleted } from '@/lib/go-back';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { archiveCustomExercise, createCustomExercise, updateCustomExercise } from '@/actions/fitness';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ActionMenu } from '@/components/ui/ActionMenu';

type Measure = 'REPS_WEIGHT' | 'REPS' | 'DURATION';
const MUSCLES = ['chest', 'shoulders', 'triceps', 'biceps', 'forearms', 'lats', 'middle back', 'lower back', 'traps', 'abdominals', 'glutes', 'quadriceps', 'hamstrings', 'calves', 'adductors', 'abductors', 'neck'];
const EQUIPMENT = ['barbell', 'dumbbell', 'cable', 'machine', 'kettlebells', 'bands', 'body only', 'other'];
const MAX_MUSCLES = 5;

export interface CreatedExercise {
  id: string;
  name: string;
  measure: Measure;
  primaryMuscles: string[];
  equipment: string | null;
}

interface Props {
  exercise?: { id: string; name: string; measure: Measure; primaryMuscles: string[]; equipment: string | null };
  /** Dentro do seletor de exercícios: devolve o exercício criado em vez de abrir a página dele. */
  onCreated?: (e: CreatedExercise) => void;
  /** Nome já escrito na pesquisa do seletor. */
  initialName?: string;
}

/**
 * R72 — Criar ou editar um exercício próprio (página inteira, ou dentro da folha do seletor com `onCreated`): nome,
 * como se regista, até 5 músculos (com o número à vista) e equipamento. Sair com alterações por guardar pede
 * confirmação. Arquivar está no «…» da página de editar (`ExerciseEditMenu`).
 */
export function CustomExerciseForm({ exercise, onCreated, initialName = '' }: Props) {
  const t = useTranslations('fitness');
  const te = useTranslations();
  const router = useRouter();
  const start0 = { name: exercise?.name ?? initialName, measure: exercise?.measure ?? ('REPS_WEIGHT' as Measure), muscles: exercise?.primaryMuscles ?? [], equipment: exercise?.equipment ?? '' };
  const [name, setName] = useState(start0.name);
  const [measure, setMeasure] = useState<Measure>(start0.measure);
  const [muscles, setMuscles] = useState<string[]>(start0.muscles);
  const [equipment, setEquipment] = useState(start0.equipment);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const dirty = !saved && (name !== start0.name || measure !== start0.measure || equipment !== start0.equipment || muscles.join('|') !== start0.muscles.join('|'));
  useLeaveGuard(dirty && !onCreated, t('custom.leaveConfirm'));

  const input = { name, measure, primaryMuscles: muscles, equipment: equipment || null };
  const save = () =>
    start(async () => {
      setError(null);
      if (exercise) {
        const res = await updateCustomExercise(exercise.id, input);
        if (!res.ok) return setError(te(res.error));
        setSaved(true);
        router.replace(`/exercises/${encodeURIComponent(exercise.id)}`);
        return router.refresh();
      }
      const res = await createCustomExercise(input);
      if (!res.ok) return setError(te(res.error));
      if (onCreated) return onCreated({ id: res.data.id, name: name.trim(), measure, primaryMuscles: muscles, equipment: equipment || null });
      setSaved(true);
      router.replace(`/exercises/${encodeURIComponent(res.data.id)}`);
    });

  return (
    <form
      className="mg-ex-form"
      aria-label={exercise ? t('custom.edit') : t('custom.newTitle')}
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) save();
      }}
    >
      <label className="mg-ex-form__field">
        <span className="mg-ex-form__label">{t('custom.name')}</span>
        <TextInput value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} autoFocus={!exercise} />
      </label>
      <SegmentedControl<Measure>
        name="measure"
        legend={t('custom.measure')}
        value={measure}
        onChange={setMeasure}
        options={(['REPS_WEIGHT', 'REPS', 'DURATION'] as const).map((m) => ({ value: m, label: t(`custom.measureShort.${m}`) }))}
      />
      <fieldset className="mg-ex-form__muscles">
        <legend className="mg-ex-form__legend">
          <span>{t('custom.musclesTitle')}</span>
          <span className="mg-ex-form__count" aria-live="polite">
            {t('custom.musclesCount', { n: muscles.length, max: MAX_MUSCLES })}
          </span>
        </legend>
        <div className="mg-ex-form__chips">
          {MUSCLES.map((m) => {
            const on = muscles.includes(m);
            return (
              <button
                key={m}
                type="button"
                className="mg-chip-toggle"
                aria-pressed={on}
                disabled={!on && muscles.length >= MAX_MUSCLES}
                onClick={() => setMuscles(on ? muscles.filter((x) => x !== m) : [...muscles, m])}
              >
                {t(`muscles.${m}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="mg-ex-form__field">
        <span className="mg-ex-form__label">{t('custom.equipment')}</span>
        <select className="mg-input" value={equipment} onChange={(e) => setEquipment(e.target.value)}>
          <option value="">{t('equipment.none')}</option>
          {EQUIPMENT.map((m) => (
            <option key={m} value={m}>
              {t(`equipment.${m}`)}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" className="mg-btn--primary mg-btn--block" loading={pending} disabled={!name.trim()}>
        {t('custom.save')}
      </Button>
    </form>
  );
}

/** Alterações por guardar: pede confirmação ao sair (fechar o separador, ‹, barra de baixo ou outro link). */
function useLeaveGuard(active: boolean, message: string) {
  useEffect(() => {
    if (!active) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href], [data-history-back]');
      if (!a || e.defaultPrevented) return;
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [active, message]);
}

/** R72 — «…» da página de editar: Arquivar, com a confirmação de sempre (o histórico fica guardado). */
export function ExerciseEditMenu({ id, name }: { id: string; name: string }) {
  const t = useTranslations('fitness');
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <ActionMenu
      label={t('custom.menu')}
      items={[
        {
          key: 'archive',
          label: t('custom.archive'),
          danger: true,
          onSelect: () =>
            start(async () => {
              if (!window.confirm(t('custom.archiveConfirm', { name }))) return;
              await archiveCustomExercise(id);
              leaveDeleted(router, `/exercises/${encodeURIComponent(id)}`, '/exercises?tab=mine');
            }),
        },
      ]}
    />
  );
}
