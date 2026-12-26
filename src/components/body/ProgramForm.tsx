'use client';

import { leaveDeleted } from '@/lib/go-back';
import Link from '@/components/ui/Link';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { archiveProgram, copyTemplate, createProgram, updateProgram } from '@/actions/fitness';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { ChevronRight } from 'lucide-react';
import { PremiumRequest } from '@/components/premium/PremiumRequest';

type Kind = 'STRENGTH' | 'STRETCH' | 'MIXED';

interface ProgramFormProps {
  /** Editar um programa existente (senão, "Novo programa"). */
  program?: { id: string; name: string; description: string | null; kind: Kind };
  templates?: { id: string; name: string; description: string }[];
  /** Falso na vista do coach: arquiva-se pelo «Descartar» do rascunho, não aqui. */
  canArchive?: boolean;
  /** "Com IA" no novo programa: `available` = recurso `ai` e chave; sem o recurso mostra o selo Premium. */
  ai?: { feature: boolean; available: boolean; premiumRequested?: boolean; offered?: boolean };
}

/** Novo programa (do zero ou a partir de um modelo) ou edição de um programa. */
export function ProgramForm({ program, templates = [], ai, canArchive = true, subtle = false, startOpen = false, closeHref }: ProgramFormProps & { subtle?: boolean; /** R52: aberto a partir do «…» (`?edit=1`). */ startOpen?: boolean; /** R52: ao cancelar ou guardar, volta a este endereço. */ closeHref?: string }) {
  const t = useTranslations('fitness.programs');
  const te = useTranslations();
  const router = useRouter();
  const [open, setOpenState] = useState(startOpen);
  const setOpen = (v: boolean) => (!v && closeHref ? router.replace(closeHref, { scroll: false }) : setOpenState(v));
  const [name, setName] = useState(program?.name ?? '');
  const [description, setDescription] = useState(program?.description ?? '');
  const [kind, setKind] = useState<Kind>(program?.kind ?? 'STRENGTH');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // R50: «Novo programa» da folha do «+» em Treinos abre este formulário (`#novo-programa`).
  useEffect(() => {
    if (program) return;
    const check = () => window.location.hash === '#novo-programa' && setOpenState(true);
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, [program]);

  if (!open) {
    return (
      <Button
        id={program ? undefined : 'novo-programa'}
        className={program ? undefined : subtle ? 'mg-program-new' : 'mg-btn--body'}
        variant={program ? 'ghost' : subtle ? 'subtle' : 'primary'}
        onClick={() => setOpen(true)}
        data-tour={program ? undefined : 'new-program'}
      >
        {program ? t('edit') : t('new')}
      </Button>
    );
  }

  const save = () =>
    start(async () => {
      const input = { name, description, kind };
      if (program) {
        const res = await updateProgram(program.id, input);
        if (!res.ok) return setError(te(res.error));
        setOpen(false);
        return router.refresh();
      }
      const res = await createProgram(input);
      if (!res.ok) return setError(te(res.error));
      router.push(`/programs/${res.data.id}`);
    });

  const applyTemplate = (id: string) =>
    start(async () => {
      const res = await copyTemplate(id);
      if (!res.ok) return setError(te(res.error));
      router.push(`/programs/${res.data.id}`);
    });

  return (
    <section id={program ? undefined : 'novo-programa'} className="mg-program-form" aria-label={program ? t('edit') : t('new')}>
      {!program && ai && ai.offered !== false && (
        <div className="mg-program-form__ai">
          {ai.available ? (
            <Link href="/ai/new" className="mg-program-form__ai-link">
              <span className="mg-ai-card__icon" aria-hidden="true">
                <MagicIcon name="sparkles" size="sm" decorative />
              </span>
              <span className="mg-ai-card__text">
                <span className="mg-ai-card__title">{t('withAi')}</span>
                <span className="mg-ai-card__meta">{t('withAiText')}</span>
              </span>
              <ChevronRight className="mg-program-form__ai-chevron" size={22} aria-hidden="true" />
            </Link>
          ) : (
            <div className="mg-program-form__ai-link" aria-disabled="true">
              <span className="mg-ai-card__icon" aria-hidden="true">
                <MagicIcon name="sparkles" size="sm" decorative />
              </span>
              <span className="mg-ai-card__text">
                <span className="mg-ai-card__title">{t('withAi')}</span>
                <span className="mg-ai-card__meta">{ai.feature ? t('withAiUnavailable') : t('withAiPremium')}</span>
              </span>
              {!ai.feature && <span className="mg-ai-card__badge">{te('ai.program.premiumBadge')}</span>}
            </div>
          )}
          {!ai.feature && <PremiumRequest requested={!!ai.premiumRequested} />}
          <h3 className="mg-body-section-title">{t('manual')}</h3>
        </div>
      )}
      <label>
        {t('name')}
        <TextInput value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <label>
        {t('description')}
        <TextInput value={description} maxLength={280} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label>
        {t('kind')}
        <select className="mg-input" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
          {(['STRENGTH', 'STRETCH', 'MIXED'] as const).map((k) => (
            <option key={k} value={k}>
              {t(`kinds.${k}`)}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
      <div className="mg-program-form__actions">
        <Button className="mg-btn--body" loading={pending} disabled={!name.trim()} onClick={save}>
          {t('save')}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t('cancel')}
        </Button>
        {program && canArchive && (
          <Button
            variant="danger"
            disabled={pending}
            onClick={() =>
              start(async () => {
                if (!window.confirm(t('archiveConfirm', { name: program.name }))) return;
                await archiveProgram(program.id);
                leaveDeleted(router, `/programs/${program.id}`, '/programs');
              })
            }
          >
            {t('archive')}
          </Button>
        )}
      </div>
      {!program && templates.length > 0 && (
        <div className="mg-program-form__templates">
          <h3 className="mg-body-section-title">{t('fromTemplate')}</h3>
          {templates.map((tpl) => (
            <button key={tpl.id} type="button" className="mg-body-welcome__option" disabled={pending} onClick={() => applyTemplate(tpl.id)}>
              <strong>{tpl.name}</strong>
              <span>{tpl.description}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
