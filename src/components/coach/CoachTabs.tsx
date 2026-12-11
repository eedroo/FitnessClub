import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

/** Separadores da área do coach: Hoje, Alunos e Dúvidas. */
export async function CoachTabs({ active }: { active: 'today' | 'students' | 'tickets' }) {
  const t = await getTranslations('coach.area.tabs');
  const tab = (id: 'today' | 'students' | 'tickets', href: string) => (
    <Link href={href} className={id === active ? 'mg-coach-tabs__tab mg-coach-tabs__tab--on' : 'mg-coach-tabs__tab'} aria-current={id === active ? 'page' : undefined}>
      {t(id)}
    </Link>
  );
  return (
    <nav className="mg-coach-tabs" aria-label={t('label')}>
      {tab('today', '/coach')}
      {tab('students', '/coach/students')}
      {tab('tickets', '/coach/tickets')}
    </nav>
  );
}
