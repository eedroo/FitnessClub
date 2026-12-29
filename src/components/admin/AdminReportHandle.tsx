'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { EyeOff, MessageCircleWarning, UserX } from 'lucide-react';
import { handleReport, type ReportDecision } from '@/actions/admin';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

const RULES = [
  ['spam', 'Spam ou publicidade'],
  ['harassment', 'Assédio ou ataques'],
  ['hate', 'Discurso de ódio'],
  ['nudity', 'Nudez ou conteúdo sexual'],
  ['violence', 'Violência ou ameaças'],
  ['misinformation', 'Informação falsa que faz mal'],
  ['other', 'Regras da comunidade'],
] as const;
type Rule = (typeof RULES)[number][0];
const LENGTHS = [
  ['d7', '7 dias'],
  ['d30', '30 dias'],
  ['forever', 'Sem fim'],
] as const;
type Length = (typeof LENGTHS)[number][0];

/**
 * R85 — Tratar uma denúncia: «Está tudo bem» ou «Tratar» (folha com esconder; esconder e avisar; suspender da
 * comunidade). Na auto-lesão, primeiro «Já contactei a pessoa», com o resto em segundo plano. Área interna, pt-PT.
 */
export function AdminReportHandle({ reportId, isProfile, selfHarm, defaultRule }: { reportId: string; isProfile: boolean; selfHarm: boolean; defaultRule: Rule }) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<'hide' | 'warn' | 'suspend' | null>(null);
  const [rule, setRule] = useState<Rule>(defaultRule);
  const [length, setLength] = useState<Length>('d7');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();

  const run = (d: ReportDecision) =>
    start(async () => {
      if (d === 'suspend') {
        const ok = await ask({
          title: 'Suspender da comunidade?',
          text: `${LENGTHS.find((l) => l[0] === length)![1]}. A pessoa deixa de publicar, comentar, gostar, convidar, pedir amizade e sai do ranking; continua a treinar e a falar com o coach. Recebe um aviso com o motivo.`,
          action: 'Suspender',
          danger: true,
        });
        if (!ok) return;
      }
      const r = await handleReport(reportId, d, d === 'warn' || d === 'suspend' ? { rule, ...(d === 'suspend' && { length }) } : {});
      if (!r.ok) setMsg(r.error);
      else setOpen(false);
    });

  const option = (key: 'hide' | 'warn' | 'suspend', icon: ReactNode, label: string, hint: string) => (
    <button type="button" className={choice === key ? 'mg-admin-option mg-admin-option--on' : 'mg-admin-option'} aria-pressed={choice === key} onClick={() => setChoice(key)}>
      <span className="mg-admin-option__icon" aria-hidden>
        {icon}
      </span>
      <span className="mg-admin-option__text">
        <span className="mg-admin-option__label">{label}</span>
        <span className="mg-admin-option__hint">{hint}</span>
      </span>
    </button>
  );

  return (
    <>
      <div className="mg-admin-report__actions">
        {selfHarm ? (
          <>
            <Button variant="primary" loading={pending} onClick={() => run('contact')}>
              Já contactei a pessoa
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(true)}>
              Outras medidas
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" loading={pending && !open} onClick={() => run('dismiss')}>
              Está tudo bem
            </Button>
            <Button variant="primary" disabled={pending} onClick={() => setOpen(true)}>
              Tratar
            </Button>
          </>
        )}
      </div>
      {msg && !open && (
        <p className="mg-admin-form__status" role="alert">
          {msg}
        </p>
      )}
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Tratar a denúncia"
        className="mg-admin-sheet"
        footer={
          choice && (
            <div className="mg-admin-confirm__actions">
              <Button variant="ghost" onClick={() => setChoice(null)}>
                Voltar
              </Button>
              <Button variant={choice === 'suspend' ? 'danger' : 'primary'} loading={pending} onClick={() => run(choice)}>
                {choice === 'hide' ? 'Esconder' : choice === 'warn' ? 'Esconder e avisar' : 'Suspender'}
              </Button>
            </div>
          )
        }
      >
        <div className="mg-admin-sheet__body">
          {selfHarm && (
            <p className="mg-admin-report__care">
              Antes de esconder ou suspender, fala com a pessoa com cuidado. Esconder pode fazê-la sentir-se mais sozinha.
            </p>
          )}
          <div className="mg-admin-options">
            {!isProfile && option('hide', <EyeOff size={20} />, isProfile ? '' : 'Esconder', 'Só o autor o continua a ver')}
            {option('warn', <MessageCircleWarning size={20} />, isProfile ? 'Avisar' : 'Esconder e avisar', 'A pessoa recebe a regra que quebrou')}
            {option('suspend', <UserX size={20} />, 'Suspender da comunidade', '7 dias, 30 dias ou sem fim. Continua a poder treinar')}
          </div>
          {(choice === 'warn' || choice === 'suspend') && (
            <label className="mg-admin-form__field">
              Regra que quebrou
              <select className="mg-input" value={rule} onChange={(e) => setRule(e.target.value as Rule)}>
                {RULES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          )}
          {choice === 'suspend' && (
            <div className="mg-admin-chips" role="radiogroup" aria-label="Duração">
              {LENGTHS.map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={length === v} className={length === v ? 'mg-admin-chip mg-admin-chip--on' : 'mg-admin-chip'} onClick={() => setLength(v)}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {msg && open && (
            <p className="mg-admin-form__status" role="alert">
              {msg}
            </p>
          )}
        </div>
      </BottomSheet>
      {askSheet}
    </>
  );
}
