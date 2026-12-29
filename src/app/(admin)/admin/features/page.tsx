import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { FEATURES, FEATURE_KEYS } from '@/lib/entitlements/features';
import { GlassCard } from '@/components/ui/GlassCard';
import { FeatureRolloutRow } from '@/components/admin/FeatureRolloutRow';
import { COACH_FLAG } from '@/lib/coach/flag';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsRow';
import { SlidersHorizontal } from 'lucide-react';

/** Interruptores globais (efeito imediato, sem novo deploy) e nº de exceções por funcionalidade. R83: mudar pede confirmação; a configuração passou para Limites e configuração (uma página por grupo). */
export default async function AdminFeaturesPage() {
  await requireAdmin();
  const [flags, overrides] = await Promise.all([
    db.featureFlag.findMany({ select: { key: true, rollout: true } }),
    db.featureOverride.groupBy({ by: ['key'], _count: { _all: true } }),
  ]);
  const rollout = new Map(flags.map((f) => [f.key, f.rollout]));
  const count = new Map(overrides.map((o) => [o.key, o._count._all]));
  return (
    <>
      <BodyHeader title="Funcionalidades" backHref="/admin/more" backLabel="Mais" />
      <p className="mg-admin__note">Escondida: ninguém (só exceções). Premium: quem é premium. Todos: toda a gente. Mudar vale logo para toda a gente e pede confirmação.</p>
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
      <SettingsGroup id="features-limits" title="Limites">
        <SettingsRow href="/admin/config" icon={SlidersHorizontal} label="Limites e configuração" hint="Um grupo por página, com o que difere da origem marcado" />
      </SettingsGroup>
    </>
  );
}
