'use client';

import { Children, useState, type ReactNode } from 'react';

/**
 * R73 — Lista com os primeiros `initial` à vista e um botão «Ver mais» que mostra o resto (nada se perde; o botão diz
 * quantos faltam). Os itens vêm do servidor como filhos.
 */
export function ShowMore({ children, initial = 5, moreLabel, as: Tag = 'ul', className }: { children: ReactNode; initial?: number; moreLabel: string; as?: 'ul' | 'ol'; className?: string }) {
  const [all, setAll] = useState(false);
  const items = Children.toArray(children);
  return (
    <>
      <Tag className={className}>{all ? items : items.slice(0, initial)}</Tag>
      {!all && items.length > initial && (
        <button type="button" className="mg-show-more" onClick={() => setAll(true)}>
          {moreLabel}
        </button>
      )}
    </>
  );
}
