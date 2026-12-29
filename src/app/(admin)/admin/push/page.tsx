import { requireAdmin } from '@/lib/admin';
import { hasPush } from '@/lib/env';
import { GlassCard } from '@/components/ui/GlassCard';
import { VapidGenerator } from '@/components/admin/VapidGenerator';
import { PushTestButton } from '@/components/admin/PushTestButton';
import { RankingAnnounceButton, RankingCatchUpButton } from '@/components/admin/RankingAnnounceButton';
import { AppBackButton, NewLookButton } from '@/components/admin/AppBackButton';
import { BodyHeader } from '@/components/body/BodyHeader';
import { BroadcastComposer } from '@/components/admin/BroadcastComposer';
import { BroadcastCancel } from '@/components/admin/BroadcastCancel';
import { db } from '@/lib/db';
import { audienceCount } from '@/lib/admin/broadcast-server';
import { AUDIENCE_LABEL, BROADCAST_PAGES, whenLabel, type BroadcastContent } from '@/lib/admin/broadcast';

const STATUS: Record<string, string> = { DRAFT: 'Rascunho testado', SCHEDULED: 'Marcado', SENDING: 'A enviar', SENT: 'Enviado', CANCELLED: 'Cancelado', FAILED: 'Falhou' };

/** Avisos (antes «Notificações»): as chaves (estado e gerar as VAPID neste dispositivo), o teste e os quatro avisos de sempre. R83: separador Avisos. */
export default async function AdminPushPage() {
  await requireAdmin();
  const configured = hasPush();
  const now = new Date();
  const [people, history] = await Promise.all([
    audienceCount('ALL', now),
    db.adminBroadcast.findMany({ where: { status: { not: 'DRAFT' } }, orderBy: { createdAt: 'desc' }, take: 20 }),
  ]);
  const eventKey = Boolean(process.env.INNGEST_EVENT_KEY);
  const signingKey = Boolean(process.env.INNGEST_SIGNING_KEY);
  const inngest = eventKey && signingKey;
  return (
    <>
      <BodyHeader title="Avisos" settings={false} />
      {/* R85: escrever um aviso (texto nas três línguas, público, página, hora) e o histórico dos avisos. */}
      <GlassCard title="Escrever um aviso">
        <BroadcastComposer initialPeople={people} />
      </GlassCard>
      {history.length > 0 && (
        <GlassCard title="Avisos enviados">
          <ul className="mg-admin-broadcasts">
            {history.map((b) => {
              const c = (b.content as unknown as BroadcastContent)['pt-PT'];
              return (
                <li key={b.id} className="mg-admin-broadcasts__row">
                  <span className="mg-admin-broadcasts__text">
                    <strong>{c.title}</strong>
                    <span className="mg-admin-broadcasts__meta">
                      {STATUS[b.status]}
                      {b.status === 'SENT' && ` a ${b.people} pessoas (${b.sent} dispositivos)`}
                      {' · '}
                      {b.status === 'SCHEDULED' && b.scheduledAt ? whenLabel(b.scheduledAt, now) : whenLabel(b.sentAt ?? b.updatedAt, now)}
                      {' · '}
                      {AUDIENCE_LABEL[b.audience]} · abre {BROADCAST_PAGES.find((p) => p.key === b.page)?.label ?? b.page}
                    </span>
                  </span>
                  {b.status === 'SCHEDULED' && <BroadcastCancel id={b.id} />}
                </li>
              );
            })}
          </ul>
        </GlassCard>
      )}
      <GlassCard title="Chaves">
        <p className="mg-admin__note">Chaves VAPID (push): {configured ? 'configuradas' : 'em falta'}</p>
        <p className="mg-admin__note">Inngest (aviso de fim de descanso e IA): {inngest ? 'configurado' : 'em falta'}</p>
        {!inngest && (
          <p className="mg-admin__note">
            INNGEST_EVENT_KEY: {eventKey ? 'ok ✓' : 'em falta'} · INNGEST_SIGNING_KEY: {signingKey ? 'ok ✓' : 'em falta'} (ambiente:{' '}
            {process.env.VERCEL_ENV ?? 'local'}). As variáveis só valem depois de um Redeploy.
          </p>
        )}
      </GlassCard>
      {!configured && (
        <GlassCard title="1. Gerar as chaves VAPID">
          <p className="mg-admin__note">
            As chaves são geradas neste dispositivo e não passam pelo servidor. Copia cada uma para a Vercel (Settings → Environment
            Variables, tipo Secret) e acrescenta VAPID_SUBJECT = mailto:o-teu-email. Depois faz Redeploy. Gera só uma vez: mudar as chaves
            obriga a reativar as notificações em todos os dispositivos.
          </p>
          <VapidGenerator />
        </GlassCard>
      )}
      <GlassCard title={configured ? 'Teste para mim' : '2. Testar (depois do Redeploy)'}>
        <PushTestButton />
      </GlassCard>
      {configured && (
        <GlassCard title="Visual novo (1.2)">
          <p className="mg-admin__note">
            Push único a todas as pessoas com notificações ligadas, na língua de cada uma: «ganhámos uma cara nova». O pop-up com as
            novidades aparece sozinho a todas as contas no próximo acesso, com ou sem notificações.
          </p>
          <NewLookButton />
        </GlassCard>
      )}
      {configured && (
        <GlassCard title="A app voltou">
          <p className="mg-admin__note">
            «Voltámos»: push a todas as pessoas com notificações ligadas, na língua de cada uma, a dizer que o app voltou a funcionar. Abre o
            app ao tocar.
          </p>
          <AppBackButton />
        </GlassCard>
      )}
      {configured && (
        <GlassCard title="Ranking semanal">
          <p className="mg-admin__note">
            Ranking semanal: os avisos de domingo (vitórias e nova semana) são automáticos (Inngest, domingo às 12h UTC). O anúncio de
            lançamento é só uma vez, daqui.
          </p>
          <RankingAnnounceButton />
          <RankingCatchUpButton />
        </GlassCard>
      )}
    </>
  );
}
