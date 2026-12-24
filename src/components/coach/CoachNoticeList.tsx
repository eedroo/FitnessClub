import { getTranslations } from 'next-intl/server';
import { Sparkles } from 'lucide-react';
import Link from '@/components/ui/Link';
import { Avatar } from '@/components/social/Avatar';
import type { AppLocale } from '@/i18n/locales';
import { agoLabel, isNoticeKey, noticeData } from '@/lib/coach/notices';

interface NoticeRow {
  id: string;
  key: string;
  data: unknown;
  createdAt: Date;
  seenAt: Date | null;
  link: { status: string } | null;
}

/**
 * R56 — Linhas dos Avisos: o texto faz-se aqui, na língua do coach, a partir da chave e dos dados guardados. Com o
 * vínculo terminado, sem textos de mensagens nem dados de saúde. Tocar abre `/coach/notices/{id}` (vai à página certa).
 */
export async function CoachNoticeList({ rows, locale, tz }: { rows: NoticeRow[]; locale: AppLocale; tz: string }) {
  const t = await getTranslations('coach.notices.items');
  const tn = await getTranslations('coach.notices');
  return (
    <ul className="mg-todo mg-todo--notices">
      {rows.map((r) => {
        if (!isNoticeKey(r.key)) return null;
        const active = !r.link || r.link.status === 'ACTIVE';
        const d = noticeData((r.data ?? {}) as Record<string, unknown>, active);
        const name = typeof d.name === 'string' ? d.name : '';
        const vals = { name, workout: '', sets: 0, from: '', to: '', exercise: '', n: 0, program: '', ...d };
        const title = t(`${r.key}.title`, vals);
        const detail = t.has(`${r.key}.sub`) && (r.key !== 'commentReply' || d.text) ? t(`${r.key}.sub`, { ...vals, text: String(d.text ?? '') }) : '';
        const when = agoLabel(r.createdAt, tz, locale);
        return (
          <li key={r.id} className={r.seenAt ? 'mg-todo__row' : 'mg-todo__row mg-todo__row--new'}>
            {name ? (
              <Avatar name={name} size={40} />
            ) : (
              <span className="mg-todo__icon" aria-hidden="true">
                <Sparkles size={20} />
              </span>
            )}
            <Link href={`/coach/notices/${r.id}`} className="mg-todo__body mg-todo__link">
              <span className="mg-todo__title">{title}</span>
              <span className="mg-todo__sub">{detail ? `${detail} · ${when}` : when}</span>
            </Link>
            {!r.seenAt && (
              <span className="mg-todo__dot">
                <span className="mg-visually-hidden">{tn('new')}</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
