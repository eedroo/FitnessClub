import { compareDates, type DateISO } from '@/lib/dates';

/** Cookie de "Agora não" do convite de lembretes (14 dias). */
export const PROMPT_DISMISS_COOKIE = 'mg-notify-dismissed';
export const PROMPT_DISMISS_DAYS = 14;

/** O convite aparece a partir do 2.º dia de uso, só em "hoje" e se não foi dispensado. */
export function shouldShowPrompt(i: { firstDay: DateISO; today: DateISO; isToday: boolean; dismissed: boolean }): boolean {
  return i.isToday && !i.dismissed && compareDates(i.firstDay, i.today) < 0;
}

/** Pedido periódico para ativar as notificações (NotificationsNudge): «Agora não» volta a perguntar daqui a 7 dias. */
export const NUDGE_COOKIE = 'mg-notify-nudge';
export const NUDGE_DAYS = 7;
