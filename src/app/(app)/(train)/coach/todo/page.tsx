import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachTodo } from '@/lib/coach/todo-server';
import type { TodoGroup } from '@/lib/coach/todo';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachAskedList, CoachTodoList } from '@/components/coach/CoachTodoList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.todo');
  return { title: t('title') };
}

const GROUPS: TodoGroup[] = ['requests', 'programs', 'reports', 'inactive'];

/**
 * R56 — Por tratar: «À tua espera» (pede uma ação; sai quando fica feito), por grupos, e «Do aluno» (o que o coach
 * pediu e ainda não chegou). As duas listas são independentes; a mesma função do Hoje e da ficha.
 */
export default async function CoachTodoPage({ searchParams }: { searchParams: { list?: string } }) {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, todo, me] = await Promise.all([getTranslations('coach.todo'), coachTodo(userId), db.user.findUnique({ where: { id: userId }, select: { timezone: true } })]);
  const tz = me?.timezone ?? 'UTC';
  const asked = searchParams.list === 'student';
  const tab = (on: boolean, href: string, label: string) => (
    <Link href={href} replace className={on ? 'mg-todo-tabs__tab mg-todo-tabs__tab--on' : 'mg-todo-tabs__tab'} aria-current={on ? 'page' : undefined}>
      {label}
    </Link>
  );
  return (
    <>
      <BodyHeader title={t('title')} backHref="/coach" backLabel={t('back')} historyBack />
      <div className="mg-body-shell__main mg-todo-page">
        <nav className="mg-todo-tabs" aria-label={t('title')}>
          {tab(!asked, '/coach/todo', t('tabWaiting', { n: todo.waiting.length }))}
          {tab(asked, '/coach/todo?list=student', t('tabAsked', { n: todo.fromStudent.length }))}
        </nav>
        {asked ? (
          todo.fromStudent.length ? (
            <section className="mg-todo-group">
              <CoachAskedList items={todo.fromStudent} locale={locale} tz={tz} />
            </section>
          ) : (
            <p className="mg-coach-hint mg-todo-page__empty">{t('askedEmpty')}</p>
          )
        ) : todo.waiting.length ? (
          GROUPS.map((g) => {
            const items = todo.waiting.filter((i) => i.group === g);
            if (!items.length) return null;
            return (
              <section key={g} className="mg-todo-group" aria-labelledby={`todo-${g}`}>
                <h2 id={`todo-${g}`} className="mg-todo-group__title">
                  {t(`groups.${g}`)}
                  <span className="mg-todo-group__count">{items.length}</span>
                </h2>
                <CoachTodoList items={items} mode="full" locale={locale} tz={tz} />
              </section>
            );
          })
        ) : (
          <p className="mg-coach-hint mg-todo-page__empty">{t('allDone')}</p>
        )}
      </div>
    </>
  );
}
