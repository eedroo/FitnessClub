import { requireAdmin } from '@/lib/admin';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { CONFIG_KEY } from '@/lib/config/server';
import { DEFAULT_CONFIG, mergeConfig } from '@/lib/config/config';
import { CONFIG_GROUPS, formValues } from '@/lib/config/fields';
import { configSlug } from '@/lib/admin/home';
import { BodyHeader } from '@/components/body/BodyHeader';
import { GlassCard } from '@/components/ui/GlassCard';
import { AdminConfigForm } from '@/components/admin/AdminConfigForm';

/**
 * R83 — Um grupo da configuração numa página. O formulário de sempre, só com os campos do grupo (os outros valores
 * seguem como estão), os diferentes da origem marcados e confirmação antes de guardar.
 */
export default async function AdminConfigGroupPage({ params }: { params: { group: string } }) {
  await requireAdmin();
  const group = CONFIG_GROUPS.find((g) => configSlug(g.title) === params.group);
  if (!group) notFound();
  const row = await db.appSetting.findUnique({ where: { key: CONFIG_KEY } });
  return (
    <>
      <BodyHeader title={group.title} backHref="/admin/config" backLabel="Limites e configuração" />
      <GlassCard>
        <AdminConfigForm groups={[group]} initial={formValues(mergeConfig(row?.value ?? null))} defaults={formValues(DEFAULT_CONFIG)} />
      </GlassCard>
    </>
  );
}
