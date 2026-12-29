import { inngest } from '../client';
import { reportJobFailure } from '../sentry';
import { runDueBroadcasts } from '@/lib/admin/broadcast-server';
import { pruneAdminHistory } from '@/lib/admin/history-server';
import { adminStatus } from '@/lib/admin/numbers-server';
import { alertAdmins } from '@/lib/admin/alerts';

/** R85 — De 5 em 5 minutos: envia os avisos marcados cuja hora chegou (cada um só uma vez). */
export const adminBroadcastCron = inngest.createFunction(
  { id: 'admin-broadcast-cron', retries: 1, onFailure: reportJobFailure('admin-broadcast-cron') },
  { cron: 'TZ=UTC */5 * * * *' },
  async ({ step }) => step.run('send-due', () => runDueBroadcasts()),
);

/** R85 — De hora a hora: apaga o histórico com mais de 12 meses e avisa os admins de um serviço parado. */
export const adminHourly = inngest.createFunction(
  { id: 'admin-hourly', retries: 1, onFailure: reportJobFailure('admin-hourly') },
  { cron: 'TZ=UTC 23 * * * *' },
  async ({ step }) => {
    const pruned = await step.run('prune-history', () => pruneAdminHistory());
    const alerts = await step.run('service-alerts', async () => {
      const rows = await adminStatus();
      let n = 0;
      for (const r of rows.filter((x) => x.health === 'fail')) n += await alertAdmins(`service:${r.key}`, `Parado: ${r.label}`, r.detail, '/admin/status');
      return n;
    });
    return { pruned, alerts };
  },
);
