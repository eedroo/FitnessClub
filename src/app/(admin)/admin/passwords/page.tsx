import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { hasEmail } from '@/lib/env';
import { GlassCard } from '@/components/ui/GlassCard';
import { AdminPasswordRequest } from '@/components/admin/AdminPasswordRequest';
import { AdminResetMode } from '@/components/admin/AdminResetMode';
import { getResetMode } from '@/lib/account/reset-mode';
import { BodyHeader } from '@/components/body/BodyHeader';

const when = (d: Date) => d.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', dateStyle: 'short', timeStyle: 'short' });

/**
 * Pedidos de nova palavra-passe (R44): enquanto o Resend não está ligado, «Esqueceu a senha?» chega aqui e o admin envia
 * à pessoa um link de uso único. Área interna, só PT-PT.
 */
export default async function AdminPasswordsPage() {
  await requireAdmin();
  const [mode, open, done] = await Promise.all([
    getResetMode(),
    db.passwordResetRequest.findMany({
      where: { resolvedAt: null },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select: { id: true, contact: true, createdAt: true, user: { select: { email: true, name: true } } },
    }),
    db.passwordResetRequest.findMany({
      where: { resolvedAt: { not: null } },
      orderBy: { resolvedAt: 'desc' },
      take: 15,
      select: { id: true, resolvedAt: true, user: { select: { email: true, name: true } } },
    }),
  ]);
  return (
    <>
      <BodyHeader title="Palavras-passe" backHref="/admin/more" backLabel="Mais" />
      <GlassCard title="Como chega a recuperação">
        <AdminResetMode mode={mode} configured={hasEmail()} />
        <p className="mg-admin__note">
          {mode === 'email' && hasEmail()
            ? 'Por email. Se um envio falhar, o pedido aparece aqui na mesma.'
            : '«Esqueceu a senha?» chega aqui. Confirma que conheces a pessoa (o contacto que deixou bate certo com a conta?) antes de enviar o link: quem o abrir escolhe a palavra-passe e entra na conta.'}
        </p>
      </GlassCard>
      <GlassCard title={`Por tratar (${open.length})`}>
        {open.length === 0 && <p className="mg-admin__note">Nenhum pedido.</p>}
        <ul className="mg-admin-feedback">
          {open.map((r) => (
            <li key={r.id} className="mg-admin-feedback__item mg-admin-form">
              <p className="mg-admin__note">
                <strong>{r.user.name ?? r.user.email}</strong> · {r.user.email} · {when(r.createdAt)}
                {r.contact ? ` · contacto: ${r.contact}` : ' · sem contacto'}
              </p>
              <AdminPasswordRequest id={r.id} open />
            </li>
          ))}
        </ul>
      </GlassCard>
      {done.length > 0 && (
        <GlassCard title="Tratados recentemente">
          <ul className="mg-admin-feedback">
            {done.map((r) => (
              <li key={r.id} className="mg-admin-feedback__item mg-admin-form">
                <p className="mg-admin__note">
                  {r.user.name ?? r.user.email} · {r.user.email} · {when(r.resolvedAt!)}
                </p>
                <AdminPasswordRequest id={r.id} open={false} />
              </li>
            ))}
          </ul>
        </GlassCard>
      )}
    </>
  );
}
