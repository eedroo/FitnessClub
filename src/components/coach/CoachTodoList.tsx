import { getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { Avatar } from '@/components/social/Avatar';
import { RemindButton } from '@/components/coach/RemindButton';
import { TodoSwapActions } from '@/components/coach/TodoSwapActions';
import { formatDayMonth } from '@/lib/dates';
import type { AppLocale } from '@/i18n/locales';
import { agoLabel } from '@/lib/coach/notices';
import type { FromStudentItem, TodoItem } from '@/lib/coach/todo';

/**
 * R56 — Linhas do «Por tratar» (Hoje, página Por tratar e ficha). `compact`: título, uma linha e a ação curta (a troca
 * abre a página para decidir). `full`: a troca mostra o pedido e decide-se ali. `student` (ficha): sem o nome do aluno.
 */
export async function CoachTodoList({ items, mode, locale, tz }: { items: TodoItem[]; mode: 'compact' | 'full' | 'student'; locale: AppLocale; tz: string }) {
  const t = await getTranslations('coach.todo');
  const solo = mode === 'student';
  const action = (href: string, label: string) => (
    <Link href={href} className="mg-todo__chip">
      {label}
    </Link>
  );
  return (
    <ul className="mg-todo">
      {items.map((i) => {
        let title = '';
        let sub = '';
        let act: React.ReactNode = null;
        let detail: React.ReactNode = null;
        const n = { name: i.name };
        switch (i.kind) {
          case 'swap':
            title = solo ? t('swap.titleSolo') : t('swap.title', n);
            sub = mode === 'full' ? agoLabel(i.at, tz, locale) : t('swap.sub', { from: i.from, to: i.to });
            if (mode === 'full')
              detail = (
                <div className="mg-todo__detail">
                  <p className="mg-todo__detail-text">{t('swap.detail', { from: i.from, to: i.to, workout: i.workoutName })}</p>
                  {i.reason && <p className="mg-todo__quote">“{i.reason}”</p>}
                  <TodoSwapActions requestId={i.id.replace(/^swap-/, '')} />
                </div>
              );
            else act = action('/coach/todo', t('see'));
            break;
          case 'ticket':
            title = solo ? t('ticket.titleSolo') : t('ticket.title', n);
            sub = `${i.exercise}: “${i.text.length > 60 ? `${i.text.slice(0, 60)}…` : i.text}”`;
            act = action(`/tickets/${i.ticketId}`, t('reply'));
            break;
          case 'anamnesis':
            title = solo ? t(i.update ? 'anamnesis.updatedSolo' : 'anamnesis.filledSolo') : t(i.update ? 'anamnesis.updated' : 'anamnesis.filled', n);
            sub = t('anamnesis.sub');
            act = action(`/coach/students/${i.studentId}/anamnesis`, t('see'));
            break;
          case 'review':
            title = solo ? t('review.titleSolo') : t('review.title', n);
            sub = i.reviewAt === i.today ? t('review.today') : t('review.since', { date: formatDayMonth(i.reviewAt, locale) });
            act = action(`/coach/students/${i.studentId}`, t('review.action'));
            break;
          case 'draft':
            title = solo ? t('draft.titleSolo', { program: i.programName }) : t('draft.title', n);
            sub = solo ? t('draft.subSolo') : t('draft.sub', { program: i.programName });
            act = action(`/programs/${i.programId}`, t('open'));
            break;
          case 'report':
            title = solo ? t(i.monthly ? 'report.monthlySolo' : 'report.weeklySolo') : t(i.monthly ? 'report.monthly' : 'report.weekly', n);
            sub = t('report.sub');
            act = action(i.monthly || solo ? `/coach/students/${i.studentId}` : '/coach/ai', t('review.action'));
            break;
          case 'inactive':
            title =
              i.alert === 'inactive' && i.daysSince != null
                ? solo
                  ? t('inactive.daysSolo', { n: i.daysSince })
                  : t('inactive.days', { name: i.name, n: i.daysSince })
                : solo
                  ? t('inactive.dropSolo')
                  : t('inactive.drop', n);
            sub = i.lastDate ? t('inactive.last', { date: formatDayMonth(i.lastDate, locale) }) : t('inactive.never');
            // Lembretes silenciados pelo aluno: «Mensagem» abre o chat.
            act = i.muted ? action(`/chat/${i.linkId}`, t('message')) : <RemindButton studentId={i.studentId} state="ready" />;
            break;
        }
        return (
          <li key={i.id} className="mg-todo__row">
            {!solo && <Avatar name={i.name} url={i.avatarUrl} size={40} />}
            <div className="mg-todo__body">
              <p className="mg-todo__title">{title}</p>
              {sub && <p className="mg-todo__sub">{sub}</p>}
              {detail}
            </div>
            {act && <div className="mg-todo__action">{act}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** R56 — «Do aluno»: o que o coach pediu e ainda não chegou, com a data do pedido. Toca para abrir a ficha. */
export async function CoachAskedList({ items, locale, tz }: { items: FromStudentItem[]; locale: AppLocale; tz: string }) {
  const t = await getTranslations('coach.todo.asked');
  return (
    <ul className="mg-todo">
      {items.map((i) => (
        <li key={i.id} className="mg-todo__row">
          <Avatar name={i.name} url={i.avatarUrl} size={40} />
          <Link href={i.formId ? `/coach/students/${i.studentId}/forms/${i.formId}` : `/coach/students/${i.studentId}`} className="mg-todo__body mg-todo__link">
            <span className="mg-todo__title">{t(i.kind, { name: i.name, form: i.formName ?? '' })}</span>
            <span className="mg-todo__sub">{i.at.getTime() > 0 ? t('since', { date: agoLabel(i.at, tz, locale) }) : t('sinceStart')}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
