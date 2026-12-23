import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { CalendarDays, Camera, ChevronRight, ClipboardList, FileText, HeartPulse, type LucideIcon } from 'lucide-react';
import { getCoachTasks } from '@/lib/coach/tasks-server';
import { TASKS_VISIBLE, type CoachTask } from '@/lib/coach/tasks';

const ICON: Record<CoachTask['kind'], LucideIcon> = { weekPlan: CalendarDays, photo: Camera, form: ClipboardList, anamnesis: HeartPulse, report: FileText };

/**
 * R49 — «Do teu coach» no Hoje, por baixo do cartão do treino, só quando há pedidos: dias da semana, foto, formulários,
 * anamnese e relatório por ler. Cada linha abre a tarefa e desaparece quando fica feita. Com mais de três, as três
 * primeiras e «Ver todos», que abre o resto dentro do próprio cartão. Nada fica a vermelho.
 */
export async function CoachTasks({ userId }: { userId: string }) {
  const data = await getCoachTasks(userId);
  if (!data?.tasks.length) return null;
  const t = await getTranslations('coach.tasks');
  const name = data.coachName;
  const row = (task: CoachTask) => {
    const Icon = ICON[task.kind];
    const [title, sub] =
      task.kind === 'weekPlan' ? [t(task.thisWeek ? 'weekPlanNow' : 'weekPlan'), t('weekPlanSub', { name })]
      : task.kind === 'photo' ? [t('photo'), t('photoSub', { name })]
      : task.kind === 'form' ? [task.name, t('formSub', { n: task.questions })]
      : task.kind === 'anamnesis' ? [t(task.update ? 'anamnesisUpdate' : 'anamnesis'), t(task.update ? 'anamnesisUpdateSub' : 'anamnesisSub', { name })]
      : [t(task.monthly ? 'monthly' : 'weekly'), t('reportSub', { name })];
    return (
      <li key={`${task.kind}-${task.id}`}>
        <Link href={task.href} className="mg-coach-tasks__row">
          <span className="mg-coach-tasks__icon" aria-hidden="true">
            <Icon size={20} strokeWidth={1.75} />
          </span>
          <span className="mg-coach-tasks__text">
            <span className="mg-coach-tasks__title">{title}</span>
            <span className="mg-coach-tasks__sub">{sub}</span>
          </span>
          <ChevronRight size={18} className="mg-coach-tasks__chevron" aria-hidden="true" />
        </Link>
      </li>
    );
  };
  const first = data.tasks.slice(0, TASKS_VISIBLE);
  const rest = data.tasks.slice(TASKS_VISIBLE);
  return (
    <section className="mg-coach-tasks" aria-labelledby="coach-tasks-title">
      <div className="mg-coach-tasks__head">
        <h2 id="coach-tasks-title" className="mg-coach-tasks__heading">
          {t('title')}
        </h2>
        <span className="mg-coach-tasks__count" aria-label={t('count', { n: data.tasks.length })}>
          {data.tasks.length}
        </span>
      </div>
      <ul className="mg-coach-tasks__list">{first.map(row)}</ul>
      {rest.length > 0 && (
        <details className="mg-coach-tasks__more">
          <summary className="mg-coach-tasks__toggle">
            <span className="mg-coach-tasks__toggle-open">{t('seeAll', { n: data.tasks.length })}</span>
            <span className="mg-coach-tasks__toggle-close">{t('seeLess')}</span>
          </summary>
          <ul className="mg-coach-tasks__list">{rest.map(row)}</ul>
        </details>
      )}
    </section>
  );
}
