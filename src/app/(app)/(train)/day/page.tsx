import { redirect } from 'next/navigation';

/** `/day` antigo: o dia de hoje vive agora no Hoje (`/`), a página inicial. Os dias passados continuam em `/day/[data]`. */
export default function DayRoute() {
  redirect('/');
}
