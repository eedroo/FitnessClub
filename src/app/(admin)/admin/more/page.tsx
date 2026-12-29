import { requireAdmin } from '@/lib/admin';
import { Activity, BarChart3, Bot, Flag, History, KeyRound, Languages, Lightbulb, Palette, SlidersHorizontal, ToggleRight, Wand2 } from 'lucide-react';
import { adminTranslations } from '@/lib/admin/numbers-server';
import { db } from '@/lib/db';
import { adminQueue } from '@/lib/admin/server';
import { autoTrainIds } from '@/lib/bots/server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsRow';

const usd = (micro: number) => `${(micro / 1_000_000).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} US$`;
const count = (n: number) => (n ? <span className="mg-admin-count">{n}</span> : undefined);

/**
 * R83 — Mais: tudo o resto, agrupado. Números (números da app, estilos de publicação, traduções), Comunidade (denúncias, ideias,
 * palavras-passe), App (funcionalidades, limites e configuração, IA e custos) e Sistema (estado dos serviços, bots e contas de teste).
 */
export default async function AdminMorePage() {
  await requireAdmin();
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [queue, ai, bots, tests, tr] = await Promise.all([
    adminQueue(),
    db.aiRequest.aggregate({ where: { createdAt: { gte: monthStart } }, _sum: { costMicroUsd: true } }),
    db.user.count({ where: { isBot: true } }),
    autoTrainIds(),
    adminTranslations(),
  ]);
  const toTranslate = Math.max(0, ...tr.gaps.map((g) => g.missing));
  return (
    <>
      <BodyHeader title="Mais" settings={false} />
      <SettingsGroup id="more-numbers" title="Números">
        <SettingsRow href="/admin/metrics" icon={BarChart3} label="Números da app" />
        <SettingsRow href="/admin/styles" icon={Palette} label="Estilos de publicação" />
        <SettingsRow href="/admin/translations" icon={Languages} label="Traduções dos exercícios" value={toTranslate ? `${toTranslate.toLocaleString('pt-PT')} por traduzir` : 'Em dia'} />
      </SettingsGroup>
      <SettingsGroup id="more-community" title="Comunidade">
        <SettingsRow href="/admin/reports" icon={Flag} label="Denúncias" value={count(queue.reports.count)} />
        <SettingsRow href="/admin/requests" icon={Lightbulb} label="Ideias das pessoas" value={count(queue.ideas.count)} />
        <SettingsRow href="/admin/passwords" icon={KeyRound} label="Palavras-passe" value={count(queue.passwords.count)} />
      </SettingsGroup>
      <SettingsGroup id="more-app" title="App">
        <SettingsRow href="/admin/features" icon={ToggleRight} label="Funcionalidades" />
        <SettingsRow href="/admin/config" icon={SlidersHorizontal} label="Limites e configuração" />
        <SettingsRow href="/admin/ai" icon={Wand2} label="IA e custos" value={usd(ai._sum.costMicroUsd ?? 0)} hint="Este mês" />
      </SettingsGroup>
      <SettingsGroup id="more-system" title="Sistema">
        <SettingsRow href="/admin/status" icon={Activity} label="Estado dos serviços" />
        <SettingsRow href="/admin/history" icon={History} label="Histórico do admin" hint="Quem fez o quê, a quem e quando" />
        <SettingsRow href="/admin/bots" icon={Bot} label="Bots e contas de teste" value={bots + tests.length || undefined} />
      </SettingsGroup>
    </>
  );
}
