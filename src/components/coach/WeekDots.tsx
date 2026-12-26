import type { WeekDot } from '@/lib/coach/student-file';

/** R58 — A semana em sete pontos (domingo a sábado): cheio = treinou, anel = planeado, ponto claro = descanso. */
export function WeekDots({ dots, label }: { dots: { date: string; state: WeekDot; today: boolean }[]; label: string }) {
  return (
    <span className="mg-week-dots" role="img" aria-label={label}>
      {dots.map((d) => (
        <span key={d.date} className={`mg-week-dots__dot mg-week-dots__dot--${d.state}${d.today ? ' mg-week-dots__dot--today' : ''}`} />
      ))}
    </span>
  );
}
