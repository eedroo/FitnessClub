import { hasPush } from '@/lib/env';
import { GlassCard } from '@/components/ui/GlassCard';
import { VapidGenerator } from '@/components/admin/VapidGenerator';
import { PushTestButton } from '@/components/admin/PushTestButton';
import { RankingAnnounceButton, RankingCatchUpButton } from '@/components/admin/RankingAnnounceButton';
import { AppBackButton, NewLookButton } from '@/components/admin/AppBackButton';
import { BodyHeader } from '@/components/body/BodyHeader';

/** Avisos (antes «Notificações»): as chaves (estado e gerar as VAPID neste dispositivo), o teste e os quatro avisos de sempre. R83: separador Avisos. */
export default function AdminPushPage() {
  const configured = hasPush();
  const eventKey = Boolean(process.env.INNGEST_EVENT_KEY);
  const signingKey = Boolean(process.env.INNGEST_SIGNING_KEY);
  const inngest = eventKey && signingKey;
  return (
    <>
      <BodyHeader title="Avisos" settings={false} />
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
