'use client';

import Link from '@/components/ui/Link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { formatDuration, timeUnit, toSeconds, type TimeUnit } from '@/lib/fitness/duration';
import { useLoc } from './SetRow';
import { StrengthTier } from '@/components/gamification/StrengthTier';
import type { StrengthTier as StrengthTierName } from '@/lib/gamification/strength';
import { removeWorkoutItem, reorderWorkoutItems, updateWorkoutItem } from '@/actions/fitness';
import type { ExerciseView } from '@/lib/fitness/types';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { ExerciseThumb } from './ExerciseThumb';
import { ReorderButtons } from './ReorderButtons';
import { TodoSwapActions } from '@/components/coach/TodoSwapActions';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { itemActions } from '@/lib/fitness/open-views';
import { lastDoneLabel } from '@/lib/fitness/programs-home';
import { formatGramsAsKg } from '@/lib/weight';
import type { DateISO } from '@/lib/dates';

export interface WorkoutItemView {
  id: string;
  exercise: ExerciseView;
  targetSets: number | null;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetSec: number | null;
  restSec: number;
  customRest: number | null;
  /** A nota do exercício (a da pessoa ou a da IA), a mesma da página do exercício. */
  notes?: string | null;
  /** Dica do coach gravada no próprio item (programas prescritos). */
  itemNote?: string | null;
  coachWhy?: string | null; // só na vista do coach
  /** Nível de força neste exercício (só os exercícios com padrão). */
  tier?: StrengthTierName | null;
  lastDoneAt: string | null;
  /** R52: o dia da última vez (fuso da pessoa) e a carga mais alta dessa sessão. */
  lastDate?: DateISO | null;
  lastWeightGrams?: number | null;
}

const WEEK_MS = 7 * 86_400_000;
const DAY_MS = 86_400_000;

/** "3 × 8–12 · descanso 90 s" (ou "1 × 30 s", "1 × 20 min" no cardio). */
export function useTargetText() {
  const t = useTranslations('fitness.target');
  const loc = useLoc();
  return (i: { targetSets: number | null; targetRepsMin: number | null; targetRepsMax: number | null; targetSec: number | null }, rest?: number, unit: TimeUnit = 'sec') => {
    const sets = i.targetSets ?? 1;
    const what = i.targetSec
      ? unit === 'min'
        ? t('minutes', { n: formatDuration(i.targetSec, unit, loc) })
        : t('seconds', { n: i.targetSec })
      : i.targetRepsMin && i.targetRepsMax && i.targetRepsMax !== i.targetRepsMin
        ? `${i.targetRepsMin}–${i.targetRepsMax}`
        : String(i.targetRepsMin ?? i.targetRepsMax ?? '');
    const base = what ? t('sets', { sets, what }) : t('setsOnly', { sets });
    return rest != null ? `${base} · ${t('rest', { n: rest })}` : base;
  };
}

/** Um exercício do treino: alvo, última vez, editar alvo, remover e reordenar. */
export function WorkoutItemRow({
  workoutId,
  item,
  ids,
  index,
  onReplace,
  onRequestSwap,
  pendingSwap = null,
  coachSwap = null,
  readOnly = false,
  coachNote = false,
  menu = false,
  reorder = false,
  today,
  onMoved,
  confirmRemove,
}: {
  workoutId: string;
  item: WorkoutItemView;
  ids: string[];
  index: number;
  /** Abre a lista para trocar este exercício por outro (mantém o alvo). */
  onReplace?: () => void;
  /** Aluno num programa do coach: abre a lista para pedir a troca ao coach. */
  onRequestSwap?: () => void;
  /** Exercício já pedido para este item (à espera do coach). */
  pendingSwap?: string | null;
  /** R64: pedido de troca do aluno, visto pelo coach (aprovar ou recusar aqui). */
  coachSwap?: { id: string; to: string; reason: string | null } | null;
  /** Programa prescrito pelo coach: o aluno vê o alvo e a dica, sem editar. */
  readOnly?: boolean;
  /** O coach a editar: mostra o campo da dica para o aluno. */
  coachNote?: boolean;
  /** R52 (vista do atleta): ações no menu «…» da linha em vez de botões à vista. */
  menu?: boolean;
  /** R52: modo reordenar (setas no lugar do menu). */
  reorder?: boolean;
  /** R52: hoje (fuso da pessoa), para «Última: ontem, 100 kg». */
  today?: DateISO;
  /** R52: depois de mover, a lista anuncia a nova posição. */
  onMoved?: (to: number) => void;
  /** R76: o aluno está a treinar agora; retirar pede confirmação. */
  confirmRemove?: string;
}) {
  const t = useTranslations('fitness.workouts');
  const ts = useTranslations('coach.swap');
  const th = useTranslations('fitness.programsHome');
  const to = useTranslations('fitness.open');
  const target = useTargetText();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const loc = useLoc();
  const [form, setForm] = useState({
    sets: String(item.targetSets ?? ''),
    min: String(item.targetRepsMin ?? ''),
    max: String(item.targetRepsMax ?? ''),
    sec: item.targetSec != null ? formatDuration(item.targetSec, timeUnit(item.exercise), loc) : '',
    rest: item.customRest === null ? '' : String(item.customRest),
  });
  const [note, setNote] = useState(item.itemNote ?? '');
  const isTime = item.exercise.measure === 'DURATION';
  const unit = timeUnit(item.exercise);
  const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v.replace(',', '.')))) || null);
  /** Tempo do alvo na unidade do exercício (minutos no cardio) → segundos. */
  const secs = (v: string) => {
    const n = toSeconds(v, unit);
    return n == null || Number.isNaN(n) || n <= 0 ? null : n;
  };
  const ago = (() => {
    if (!item.lastDoneAt) return null;
    const ms = Date.now() - new Date(item.lastDoneAt).getTime();
    return ms >= WEEK_MS ? t('lastWeeks', { n: Math.floor(ms / WEEK_MS) }) : t('lastDays', { n: Math.max(0, Math.floor(ms / DAY_MS)) });
  })();

  const save = () =>
    start(async () => {
      await updateWorkoutItem(item.id, {
        targetSets: num(form.sets),
        ...(isTime ? { targetSec: secs(form.sec) } : { targetRepsMin: num(form.min), targetRepsMax: num(form.max) }),
        restSec: form.rest.trim() === '' ? null : Math.round(Number(form.rest)),
        ...(coachNote ? { notes: note.trim() || null } : {}),
      });
      setEditing(false);
      router.refresh();
    });

  const field = (key: keyof typeof form, label: string, decimal = false) => (
    <label>
      {label}
      <TextInput inputMode={decimal ? 'decimal' : 'numeric'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value.replace(decimal ? /[^\d.,]/g : /[^\d]/g, '').slice(0, 5) })} />
    </label>
  );

  const editForm = (
        <div className="mg-workout-item-form">
          {field('sets', t('targetSets'))}
          {isTime ? field('sec', unit === 'min' ? t('targetMin') : t('targetSec'), unit === 'min') : (
            <>
              {field('min', t('repsMin'))}
              {field('max', t('repsMax'))}
            </>
          )}
          {field('rest', t('restOwn'))}
          {coachNote && (
            <label className="mg-workout-item-form__note">
              {t('coachNote')}
              <TextInput value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} />
            </label>
          )}
          <div className="mg-workout-item__actions">
            <Button className="mg-btn--body" loading={pending} onClick={save}>
              {t('save')}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              {t('cancel')}
            </Button>
          </div>
        </div>
  );

  if (menu) {
    const actions = itemActions({ readOnly, canSwap: !!onRequestSwap, pendingSwap });
    const lastLabel = (() => {
      const l = today ? lastDoneLabel(item.lastDate ?? null, today) : null;
      if (!l) return null;
      const when = l.kind === 'today' ? th('today') : l.kind === 'yesterday' ? th('yesterday') : new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${l.date}T00:00:00Z`)).replace('.', '');
      return th('last', { when: item.lastWeightGrams != null ? `${when}, ${formatGramsAsKg(item.lastWeightGrams, loc)} kg` : when });
    })();
    return (
      <li className="mg-workout-item mg-workout-item--menu">
        <div className="mg-workout-item__head">
          <ExerciseThumb src={item.exercise.thumb} className="mg-workout-item__thumb" />
          <span className="mg-workout-item__text">
            <span className="mg-workout-item__title">
              <Link href={`/exercises/${encodeURIComponent(item.exercise.id)}`} className="mg-workout-item__name">
                {item.exercise.name}
              </Link>
              {item.tier && <StrengthTier tier={item.tier} compact />}
            </span>
            <span className="mg-workout-item__target">{target(item, item.restSec, unit)}</span>
            {lastLabel && <span className="mg-workout-item__last">{lastLabel}</span>}
            {item.notes && <span className="mg-workout-item__note">{item.notes}</span>}
            {pendingSwap && <span className="mg-workout-item__swap-pending">{ts('pending', { name: pendingSwap })}</span>}
          </span>
          {reorder ? (
            <ReorderButtons ids={ids} index={index} onReorder={(order) => reorderWorkoutItems(workoutId, order)} onMoved={onMoved} />
          ) : (
            <ActionMenu
              variant="row"
              label={to('itemMenu', { name: item.exercise.name })}
              items={actions.map((a) => ({
                key: a,
                label: a === 'editTarget' ? t('editTarget') : a === 'replace' ? t('replace') : a === 'remove' ? t('remove') : a === 'changeSwap' ? ts('change') : ts('request'),
                danger: a === 'remove',
                onSelect: () => {
                  if (a === 'editTarget') setEditing(true);
                  else if (a === 'replace') onReplace?.();
                  else if (a === 'remove')
                    (!confirmRemove || window.confirm(confirmRemove)) &&
                    start(async () => {
                      await removeWorkoutItem(item.id);
                      router.refresh();
                    });
                  else onRequestSwap?.();
                },
              }))}
            />
          )}
        </div>
        {coachSwap && (
          <div className="mg-workout-item__swap-ask" role="group" aria-label={ts('askLabel', { name: item.exercise.name })}>
            <p className="mg-workout-item__swap-text">
              <strong>{ts('asked', { name: coachSwap.to })}</strong>
              {coachSwap.reason && <span> {coachSwap.reason}</span>}
            </p>
            <TodoSwapActions requestId={coachSwap.id} />
          </div>
        )}
        {editing && !readOnly && editForm}
      </li>
    );
  }

  return (
    <li className="mg-workout-item">
      <div className="mg-workout-item__head">
        <ExerciseThumb src={item.exercise.thumb} className="mg-workout-item__thumb" />
        <span className="mg-workout-item__text">
          <Link href={`/exercises/${encodeURIComponent(item.exercise.id)}`} className="mg-workout-item__name">
            {item.exercise.name}
          </Link>
          {item.tier && <StrengthTier tier={item.tier} compact />}
          <span className="mg-workout-item__target">{target(item, item.restSec, unit)}</span>
          {item.notes && <span className="mg-workout-item__note">{item.notes}</span>}
          {item.coachWhy && (
            <span className="mg-workout-item__why">
              <strong>{t('coachWhy')}</strong> {item.coachWhy}
            </span>
          )}
          {ago && <span className="mg-workout-item__last">{ago}</span>}
        </span>
        {!readOnly && <ReorderButtons ids={ids} index={index} onReorder={(order) => reorderWorkoutItems(workoutId, order)} />}
      </div>
      {readOnly && onRequestSwap ? (
        <div className="mg-workout-item__swap">
          {pendingSwap && <span className="mg-workout-item__swap-pending">{ts('pending', { name: pendingSwap })}</span>}
          <Button variant="ghost" onClick={onRequestSwap}>
            {pendingSwap ? ts('change') : ts('request')}
          </Button>
        </div>
      ) : readOnly ? null : editing ? (
        editForm
      ) : (
        <div className="mg-workout-item__actions">
          <Button variant="ghost" onClick={() => setEditing(true)}>
            {t('editTarget')}
          </Button>
          {onReplace && (
            <Button variant="ghost" disabled={pending} onClick={onReplace}>
              {t('replace')}
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() =>
              (!confirmRemove || window.confirm(confirmRemove)) &&
              start(async () => {
                await removeWorkoutItem(item.id);
                router.refresh();
              })
            }
          >
            {t('remove')}
          </Button>
        </div>
      )}
    </li>
  );
}
