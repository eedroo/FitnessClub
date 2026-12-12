import { db } from '@/lib/db';
import { FEATURES, FEATURE_KEYS } from '@/lib/entitlements/features';
import { GlassCard } from '@/components/ui/GlassCard';
import { FeatureRolloutRow } from '@/components/admin/FeatureRolloutRow';
import { COACH_FLAG } from '@/lib/coach/flag';
import { CONFIG_KEY } from '@/lib/config/server';
import { mergeConfig } from '@/lib/config/config';
import { AdminConfigForm } from '@/components/admin/AdminConfigForm';

/** Interruptores globais (efeito imediato, sem novo deploy) e nº de excepções por funcionalidade. */
export default async function AdminFeaturesPage() {
  const [flags, overrides, config] = await Promise.all([
    db.featureFlag.findMany({ select: { key: true, rollout: true } }),
    db.featureOverride.groupBy({ by: ['key'], _count: { _all: true } }),
    db.appSetting.findUnique({ where: { key: CONFIG_KEY } }),
  ]);
  const stored = config?.value ?? null;
  const rollout = new Map(flags.map((f) => [f.key, f.rollout]));
  const count = new Map(overrides.map((o) => [o.key, o._count._all]));
  return (
    <>
      <h1 className="mg-admin__title">Funcionalidades</h1>
      <p className="mg-admin__note">Escondida: ninguém (só excepções). Premium: quem é premium. Todos: toda a gente.</p>
      <GlassCard>
        {FEATURE_KEYS.map((key) => (
          <FeatureRolloutRow
            key={key}
            featureKey={key}
            rollout={rollout.get(key) ?? FEATURES[key].defaultRollout}
            overrides={count.get(key) ?? 0}
          />
        ))}
      </GlassCard>
      <h2 className="mg-admin__title">Módulo Coach</h2>
      <p className="mg-admin__note">Escondida: ninguém vê. Beta: só coaches marcados como beta e os alunos deles. Todos: qualquer pessoa pode pedir para ser coach.</p>
      <GlassCard>
        <FeatureRolloutRow featureKey={COACH_FLAG} rollout={rollout.get(COACH_FLAG) ?? 'HIDDEN'} overrides={0} premiumLabel="Beta" />
      </GlassCard>
      <h2 className="mg-admin__title">Configuração</h2>
      <p className="mg-admin__note">
        Limites do grátis (paywall ligado por omissão; para desligar, enabled: false), vagas por omissão, limites do chat e dos chamados, quota de IA por coach. Escreve só o que muda; o resto
        segue os valores por omissão (em baixo).
      </p>
      <GlassCard>
        <AdminConfigForm initial={JSON.stringify(stored ?? {}, null, 2)} />
        <details>
          <summary className="mg-admin__note">Valores efetivos</summary>
          <pre className="mg-admin-config__input">{JSON.stringify(mergeConfig(stored), null, 2)}</pre>
        </details>
      </GlassCard>
    </>
  );
}
