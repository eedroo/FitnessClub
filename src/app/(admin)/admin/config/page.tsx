import { requireAdmin } from '@/lib/admin';
import { FileImage, GraduationCap, Lock, SlidersHorizontal, UserRound, Users, Wand2, type LucideIcon } from 'lucide-react';
import { db } from '@/lib/db';
import { CONFIG_KEY } from '@/lib/config/server';
import { DEFAULT_CONFIG, mergeConfig } from '@/lib/config/config';
import { CONFIG_GROUPS, formValues } from '@/lib/config/fields';
import { changedCount, configSlug } from '@/lib/admin/home';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsRow';

const ICONS: Record<string, LucideIcon> = {
  'plano-gratis-utilizadores': Lock,
  conta: UserRound,
  ia: Wand2,
  'coach-gratis': GraduationCap,
  'coach-geral': Users,
  ficheiros: FileImage,
};

/** R83 — Limites e configuração: um grupo de `CONFIG_GROUPS` por linha, com quantos valores tem e quantos diferem da origem. */
export default async function AdminConfigPage() {
  await requireAdmin();
  const row = await db.appSetting.findUnique({ where: { key: CONFIG_KEY } });
  const values = formValues(mergeConfig(row?.value ?? null));
  const defaults = formValues(DEFAULT_CONFIG);
  return (
    <>
      <BodyHeader title="Limites e configuração" backHref="/admin/more" backLabel="Mais" />
      <SettingsGroup id="config-groups">
        {CONFIG_GROUPS.map((g) => {
          const slug = configSlug(g.title);
          const changed = changedCount(
            g.fields.map((f) => f.path),
            values,
            defaults,
          );
          return (
            <SettingsRow
              key={slug}
              href={`/admin/config/${slug}`}
              icon={ICONS[slug] ?? SlidersHorizontal}
              label={g.title}
              hint={changed ? `${changed} ${changed === 1 ? 'alterado' : 'alterados'}` : undefined}
              value={`${g.fields.length} ${g.fields.length === 1 ? 'valor' : 'valores'}`}
            />
          );
        })}
      </SettingsGroup>
      <p className="mg-admin__note">O que difere do valor de origem aparece marcado. Mudar vale logo para toda a gente e pede sempre confirmação.</p>
    </>
  );
}
