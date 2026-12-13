import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';

type Tab = 'today' | 'students' | 'programs' | 'inbox';

/** Separadores da área do coach: Hoje, Alunos, Programas e Mensagens. No modo coach a barra de baixo faz este papel. */
export async function CoachTabs({ active, hidden = false }: { active: Tab; hidden?: boolean }) {
  if (hidden) return null;
  const t = await getTranslations('coach.nav');
  const tab = (id: Tab, href: string) => (
    <Link href={href} className={id === active ? 'mg-coach-tabs__tab mg-coach-tabs__tab--on' : 'mg-coach-tabs__tab'} aria-current={id === active ? 'page' : undefined}>
      {t(id)}
    </Link>
  );
  return (
    <nav className="mg-coach-tabs" aria-label={t('label')}>
      {tab('today', '/coach')}
      {tab('students', '/coach/students')}
      {tab('programs', '/coach/programs')}
      {tab('inbox', '/coach/inbox')}
    </nav>
  );
}
