import { redirect } from 'next/navigation';
import { questionFilter } from '@/lib/coach/inbox';

/** R65: a fila de dúvidas passou a ser o separador Dúvidas das Mensagens; o filtro antigo mantém-se. */
export default function CoachTicketsPage({ searchParams }: { searchParams: { status?: string } }) {
  redirect(`/coach/inbox?tab=questions&status=${questionFilter(searchParams.status)}`);
}
