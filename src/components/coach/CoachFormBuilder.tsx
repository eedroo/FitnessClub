'use client';

import { leaveDeleted } from '@/lib/go-back';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';
import { archiveCoachForm, duplicateCoachForm, saveCoachForm } from '@/actions/coach-forms';
import { FORM_LIMITS, QUESTION_TYPES, newQuestionId, type FormQuestion, type QuestionType } from '@/lib/coach/forms';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { useLeaveGuard } from '@/lib/use-leave-guard';

type Draft = { name: string; description: string; questions: FormQuestion[] };

const withOptions = (t: QuestionType) => t === 'single' || t === 'multi';

/**
 * Editor de um formulário do coach: nome, descrição e perguntas (tipo, texto, ajuda, obrigatória, opções), com subir,
 * descer, apagar e acrescentar. Guarda tudo de uma vez; duplicar e arquivar ficam no fim.
 * R63: um cartão por pergunta, com subir, descer e apagar no «…» de cada uma; «Guardar» fixo em baixo quando há
 * alterações; sair com alterações por guardar pede confirmação.
 */
export function CoachFormBuilder({ id, initial }: { id: string; initial: Draft }) {
  const t = useTranslations('coach.forms');
  const te = useTranslations();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(initial);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  useLeaveGuard(dirty, t('leaveConfirm'));

  const update = (fn: (d: Draft) => Draft) => {
    setDraft(fn);
    setDirty(true);
    setMsg(null);
  };
  const setQ = (i: number, patch: Partial<FormQuestion>) => update((d) => ({ ...d, questions: d.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) }));
  const move = (i: number, to: number) =>
    update((d) => {
      const qs = [...d.questions];
      const [x] = qs.splice(i, 1);
      qs.splice(to, 0, x!);
      return { ...d, questions: qs };
    });
  const add = () =>
    update((d) => ({ ...d, questions: [...d.questions, { id: newQuestionId(d.questions.map((q) => q.id)), type: 'text', label: '', required: false }] }));

  const save = () =>
    start(async () => {
      const res = await saveCoachForm(id, draft);
      if (!res.ok) return setMsg({ ok: false, text: te(res.error) });
      setDirty(false);
      setMsg({ ok: true, text: t('saved') });
      router.refresh();
    });

  return (
    <div className="mg-form-builder">
      <label className="mg-form-builder__field">
        {t('name')}
        <TextInput value={draft.name} maxLength={FORM_LIMITS.name} onChange={(e) => update((d) => ({ ...d, name: e.target.value }))} />
      </label>
      <label className="mg-form-builder__field">
        {t('description')}
        <textarea className="mg-input mg-notes__input" rows={2} maxLength={FORM_LIMITS.description} value={draft.description} onChange={(e) => update((d) => ({ ...d, description: e.target.value }))} />
      </label>

      <ol className="mg-form-builder__list">
        {draft.questions.map((q, i) => (
          <li key={q.id} className="mg-form-builder__q">
            <div className="mg-form-builder__q-head">
              <span className="mg-form-builder__n">{i + 1}</span>
              <select className="mg-input mg-form-builder__type" value={q.type} aria-label={t('type')} onChange={(e) => {
                const type = e.target.value as QuestionType;
                setQ(i, { type, options: withOptions(type) ? (q.options?.length ? q.options : ['', '']) : undefined });
              }}>
                {QUESTION_TYPES.map((ty) => (
                  <option key={ty} value={ty}>
                    {t(`types.${ty}`)}
                  </option>
                ))}
              </select>
              <ActionMenu
                variant="row"
                label={t('questionMenu', { n: i + 1 })}
                items={[
                  ...(i > 0 ? [{ key: 'up', label: te('fitness.moveUp'), onSelect: () => move(i, i - 1) }] : []),
                  ...(i < draft.questions.length - 1 ? [{ key: 'down', label: te('fitness.moveDown'), onSelect: () => move(i, i + 1) }] : []),
                  ...(draft.questions.length > 1 ? [{ key: 'remove', label: t('removeQuestion'), danger: true, onSelect: () => update((d) => ({ ...d, questions: d.questions.filter((_, k) => k !== i) })) }] : []),
                ]}
              />
            </div>
            <TextInput value={q.label} maxLength={FORM_LIMITS.label} placeholder={t('label')} aria-label={t('label')} onChange={(e) => setQ(i, { label: e.target.value })} />
            <TextInput value={q.help ?? ''} maxLength={FORM_LIMITS.help} placeholder={t('help')} aria-label={t('help')} onChange={(e) => setQ(i, { help: e.target.value })} />
            {withOptions(q.type) && (
              <div className="mg-form-builder__options">
                {(q.options ?? []).map((o, k) => (
                  <div key={k} className="mg-form-builder__option">
                    <TextInput value={o} maxLength={80} placeholder={t('option', { n: k + 1 })} aria-label={t('option', { n: k + 1 })} onChange={(e) => setQ(i, { options: q.options!.map((x, j) => (j === k ? e.target.value : x)) })} />
                    <button type="button" className="mg-icon-btn" aria-label={t('removeOption')} disabled={(q.options?.length ?? 0) <= 2} onClick={() => setQ(i, { options: q.options!.filter((_, j) => j !== k) })}>
                      <X size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {(q.options?.length ?? 0) < FORM_LIMITS.options && (
                  <Button variant="ghost" onClick={() => setQ(i, { options: [...(q.options ?? []), ''] })}>
                    {t('addOption')}
                  </Button>
                )}
              </div>
            )}
            {q.type === 'scale' && <p className="mg-coach-hint">{t('scaleHint')}</p>}
            <label className="mg-form-builder__req">
              <input type="checkbox" checked={q.required} onChange={(e) => setQ(i, { required: e.target.checked })} />
              {t('required')}
            </label>
          </li>
        ))}
      </ol>

      {draft.questions.length < FORM_LIMITS.questions && (
        <Button variant="subtle" onClick={add}>
          <Plus size={16} aria-hidden="true" /> {t('addQuestion')}
        </Button>
      )}
      {msg && (
        <p className={msg.ok ? 'mg-form__status mg-form__status--ok' : 'mg-form__status mg-form__status--error'} role={msg.ok ? 'status' : 'alert'}>
          {msg.text}
        </p>
      )}
      {dirty && (
        <div className="mg-body-cta mg-form-builder__save">
          <Button className="mg-btn--body" loading={pending} onClick={save}>
            {t('save')}
          </Button>
        </div>
      )}
      <div className="mg-form-builder__actions">
        <Button
          variant="ghost"
          disabled={pending || dirty}
          onClick={() =>
            start(async () => {
              const res = await duplicateCoachForm(id);
              if (res.ok) router.push(`/coach/forms/${res.data.id}`);
              else setMsg({ ok: false, text: te(res.error) });
            })
          }
        >
          {t('duplicate')}
        </Button>
        <Button
          variant="ghost"
          disabled={pending}
          onClick={() =>
            start(async () => {
              if (!window.confirm(t('archiveConfirm'))) return;
              const res = await archiveCoachForm(id);
              if (res.ok) leaveDeleted(router, `/coach/forms/${id}`, '/coach/programs?view=forms');
              else setMsg({ ok: false, text: te(res.error) });
            })
          }
        >
          {t('archive')}
        </Button>
      </div>
    </div>
  );
}
