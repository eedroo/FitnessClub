import { requireAdmin } from '@/lib/admin';
import { ExternalLink } from 'lucide-react';
import Link from '@/components/ui/Link';
import { adminStatus, SENTRY_URL_ENV } from '@/lib/admin/numbers-server';
import { HEALTH_LABEL } from '@/lib/admin/numbers';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup } from '@/components/settings/SettingsRow';

export const dynamic = 'force-dynamic';

/**
 * R84 — Estado dos serviços, ao vivo. Verde só quando se mede mesmo; o que não se consegue medir diz «Sem dados».
 */
export default async function AdminStatusPage() {
  await requireAdmin();
  const rows = await adminStatus();
  return (
    <>
      <BodyHeader title="Estado" backHref="/admin/more" backLabel="Mais" />
      <SettingsGroup id="status-services" title="Serviços">
        <ul className="mg-admin-status">
          {rows.map((r) => {
            const body = (
              <>
                <span className={`mg-admin-status__dot mg-admin-status__dot--${r.health}`} aria-hidden />
                <span className="mg-admin-status__text">
                  <span className="mg-admin-status__label">{r.label}</span>
                  <span className="mg-admin-status__detail">{r.detail}</span>
                </span>
                <span className={`mg-admin-status__state mg-admin-status__state--${r.health}`}>{HEALTH_LABEL[r.health]}</span>
                {r.href && r.key === 'errors' && <ExternalLink size={16} aria-hidden />}
              </>
            );
            return (
              <li key={r.key}>
                {r.href ? (
                  r.key === 'errors' ? (
                    <a className="mg-admin-status__row" href={r.href} target="_blank" rel="noreferrer">
                      {body}
                    </a>
                  ) : (
                    <Link className="mg-admin-status__row" href={r.href}>
                      {body}
                    </Link>
                  )
                ) : (
                  <div className="mg-admin-status__row">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </SettingsGroup>
      <p className="mg-admin__note">
        Notificações: falhas são avisos de hoje que não chegaram a nenhum dispositivo de quem tem notificações ligadas. Tarefas: a de hora a
        hora deixa um sinal; mais de 2 h sem ele é atenção. A ligação ao Sentry aparece com a variável {SENTRY_URL_ENV}.
      </p>
    </>
  );
}
