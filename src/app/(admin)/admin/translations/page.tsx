import { requireAdmin } from '@/lib/admin';
import { adminTranslations } from '@/lib/admin/numbers-server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup } from '@/components/settings/SettingsRow';
import { formatTimeInTz } from '@/lib/dates';

const LOCALE_NAME = { 'pt-PT': 'Português de Portugal', 'pt-BR': 'Português do Brasil' } as const;

/** R84 — Traduções dos exercícios: quantos ainda têm «Como se faz» só em inglês, por língua, pelos mais usados. */
export default async function AdminTranslationsPage() {
  await requireAdmin();
  const { computedAt, gaps } = await adminTranslations();
  return (
    <>
      <BodyHeader title="Traduções dos exercícios" backHref="/admin/more" backLabel="Mais" />
      <p className="mg-admin-sub mg-admin__note">
        Exercícios da biblioteca com «Como se faz» em inglês e ainda não traduzidos. Ordenados pelas séries registadas, para saberes
        por onde continuar. Calculado às {formatTimeInTz(computedAt, 'Europe/Lisbon')}.
      </p>
      {gaps.map((g) => (
        <SettingsGroup key={g.locale} id={`tr-${g.locale}`} title={`${LOCALE_NAME[g.locale]} · ${g.missing.toLocaleString('pt-PT')} de ${g.total.toLocaleString('pt-PT')}`}>
          {g.top.length ? (
            <ol className="mg-admin-rank">
              {g.top.map((e) => (
                <li key={e.id} className="mg-admin-rank__row">
                  <span className="mg-admin-rank__name">{e.name}</span>
                  <span className="mg-admin-rank__value mg-num">{e.uses ? `${e.uses.toLocaleString('pt-PT')} ${e.uses === 1 ? 'série' : 'séries'}` : 'Sem uso'}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mg-admin-rank__empty">Tudo traduzido.</p>
          )}
        </SettingsGroup>
      ))}
      <p className="mg-admin__note">Mostra os 15 primeiros de cada língua.</p>
    </>
  );
}
