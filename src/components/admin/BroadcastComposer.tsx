'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { broadcastAudience, sendBroadcast, testBroadcast, type BroadcastInput } from '@/actions/admin';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';
import { AUDIENCE_LABEL, AUDIENCES, BODY_MAX, BROADCAST_LOCALES, BROADCAST_PAGES, TITLE_MAX, type Audience, type BroadcastContent, type BroadcastLocale } from '@/lib/admin/broadcast';

const LANG_LABEL: Record<BroadcastLocale, string> = { 'pt-PT': 'Portugal', 'pt-BR': 'Brasil', en: 'Inglês' };
const empty = (): BroadcastContent => ({ 'pt-PT': { title: '', body: '' }, 'pt-BR': { title: '', body: '' }, en: { title: '', body: '' } });
const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);

/**
 * R85 — Escrever um aviso: título e texto nas três línguas, para quem, que página abre e quando. Mostra quantas pessoas
 * recebem e como fica no telemóvel. Só envia depois de um teste para mim com aquele texto exato; mudar o texto pede
 * outro teste. Confirmação com o número de pessoas; o mesmo formulário nunca envia duas vezes.
 */
export function BroadcastComposer({ initialPeople }: { initialPeople: number }) {
  const router = useRouter();
  const [key, setKey] = useState(newKey);
  const [lang, setLang] = useState<BroadcastLocale>('pt-PT');
  const [content, setContent] = useState<BroadcastContent>(empty);
  const [audience, setAudience] = useState<Audience>('ALL');
  const [page, setPage] = useState<string>('today');
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState('');
  const [people, setPeople] = useState<number | null>(initialPeople);
  const [tested, setTested] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();

  useEffect(() => {
    let live = true;
    setPeople(null);
    broadcastAudience(audience).then((r) => live && setPeople(r.ok ? r.people : 0));
    return () => {
      live = false;
    };
  }, [audience]);

  const snapshot = useMemo(() => JSON.stringify({ content, page }), [content, page]);
  const complete = BROADCAST_LOCALES.every((l) => content[l].title.trim() && content[l].body.trim());
  const changedSinceTest = tested !== null && tested !== snapshot;
  const input = (): BroadcastInput => ({ key, content, audience, page, scheduledAt: when === 'later' && at ? new Date(at).toISOString() : null });
  const set = (field: 'title' | 'body', v: string) => setContent((c) => ({ ...c, [lang]: { ...c[lang], [field]: v } }));
  const c = content[lang];

  const test = () =>
    start(async () => {
      setMsg(null);
      const r = await testBroadcast(input());
      if (r.ok) {
        setTested(snapshot);
        setMsg({ ok: true, text: 'Teste enviado para os teus dispositivos. Se estiver bem, podes enviar.' });
      } else setMsg({ ok: false, text: r.error });
    });

  const send = () =>
    start(async () => {
      setMsg(null);
      const n = people ?? 0;
      const later = when === 'later' && at;
      const ok = await ask({
        title: later ? 'Marcar este aviso?' : 'Enviar este aviso?',
        text: `${n === 1 ? 'Vai para 1 pessoa' : `Vai para ${n.toLocaleString('pt-PT')} pessoas`} (${AUDIENCE_LABEL[audience].toLowerCase()}), na língua de cada uma${later ? `, a ${new Date(at).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}` : ''}. Não se desfaz.`,
        action: later ? 'Marcar' : `Enviar a ${n.toLocaleString('pt-PT')}`,
      });
      if (!ok) return;
      const r = await sendBroadcast(input());
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setMsg({ ok: true, text: r.scheduled ? 'Aviso marcado. Podes cancelá-lo no histórico até à hora.' : `Enviado: ${r.people} pessoas, ${r.sent} dispositivos.` });
      setKey(newKey());
      setContent(empty());
      setTested(null);
      router.refresh();
    });

  return (
    <div className="mg-admin-compose">
      <SegmentedControl name="lang" legend="Língua" hideLegend value={lang} onChange={setLang} options={BROADCAST_LOCALES.map((l) => ({ value: l, label: LANG_LABEL[l] }))} />
      <label className="mg-admin-compose__field">
        <span>Título ({LANG_LABEL[lang]})</span>
        <input className="mg-input" value={c.title} maxLength={TITLE_MAX} onChange={(e) => set('title', e.target.value)} />
        <span className="mg-admin-compose__count">
          {c.title.length}/{TITLE_MAX}
        </span>
      </label>
      <label className="mg-admin-compose__field">
        <span>Texto ({LANG_LABEL[lang]})</span>
        <textarea className="mg-input" rows={3} value={c.body} maxLength={BODY_MAX} onChange={(e) => set('body', e.target.value)} />
        <span className="mg-admin-compose__count">
          {c.body.length}/{BODY_MAX}
        </span>
      </label>
      <p className="mg-admin__note">
        {BROADCAST_LOCALES.map((l) => `${LANG_LABEL[l]} ${content[l].title.trim() && content[l].body.trim() ? '✓' : '—'}`).join(' · ')}
      </p>

      <div className="mg-admin-phone" aria-label="Como fica no telemóvel">
        <span className="mg-admin-phone__icon" aria-hidden />
        <span className="mg-admin-phone__text">
          <span className="mg-admin-phone__app">FitnessClub · agora</span>
          <strong className="mg-admin-phone__title">{c.title || 'Título do aviso'}</strong>
          <span className="mg-admin-phone__body">{c.body || 'O texto aparece aqui, como no ecrã bloqueado.'}</span>
        </span>
      </div>

      <label className="mg-admin-compose__field">
        <span>Para quem</span>
        <select className="mg-input" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
          {AUDIENCES.map((a) => (
            <option key={a} value={a}>
              {AUDIENCE_LABEL[a]}
            </option>
          ))}
        </select>
        <span className="mg-admin-compose__count" aria-live="polite">
          {people == null ? 'A contar…' : `${people.toLocaleString('pt-PT')} ${people === 1 ? 'pessoa recebe' : 'pessoas recebem'} (com notificações ligadas)`}
        </span>
      </label>
      <label className="mg-admin-compose__field">
        <span>Abre a página</span>
        <select className="mg-input" value={page} onChange={(e) => setPage(e.target.value)}>
          {BROADCAST_PAGES.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <SegmentedControl
        name="when"
        legend="Quando"
        value={when}
        onChange={setWhen}
        options={[
          { value: 'now', label: 'Agora' },
          { value: 'later', label: 'Marcar' },
        ]}
      />
      {when === 'later' && (
        <label className="mg-admin-compose__field">
          <span>Dia e hora (deste dispositivo)</span>
          <input className="mg-input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        </label>
      )}

      {changedSinceTest && <p className="mg-admin-form__status">O texto mudou desde o teste: faz outro teste antes de enviar.</p>}
      {msg && (
        <p className="mg-admin-form__status" role={msg.ok ? 'status' : 'alert'}>
          {msg.text}
        </p>
      )}
      <div className="mg-admin-compose__actions">
        <Button variant="ghost" loading={pending} disabled={!complete} onClick={test}>
          Teste para mim
        </Button>
        <Button variant="primary" disabled={pending || !complete || tested !== snapshot || (when === 'later' && !at)} onClick={send}>
          {when === 'later' ? 'Marcar' : 'Enviar a todos'}
        </Button>
      </div>
      <p className="mg-admin__note">Entre dois avisos passam pelo menos 12 horas. A página que abre escolhe-se nesta lista.</p>
      {askSheet}
    </div>
  );
}
