'use client';

import { useState, type ReactNode } from 'react';

export interface StudentTab {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * Separadores da ficha do aluno (Resumo · Treinos · Volume · Corpo · Força…). O conteúdo vem do servidor; a barra
 * desliza na horizontal quando não cabe. Abre em `initial` (ex.: `?tab=volume`).
 */
export function StudentTabs({ label, tabs, initial }: { label: string; tabs: StudentTab[]; initial?: string }) {
  const [tab, setTab] = useState(tabs.some((t) => t.id === initial) ? initial! : tabs[0]?.id);
  return (
    <>
      <div className="mg-ex-tabs mg-student-tabs" role="tablist" aria-label={label}>
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`student-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`student-panel-${t.id}`}
            className="mg-ex-tabs__tab mg-student-tabs__tab"
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} id={`student-panel-${t.id}`} role="tabpanel" aria-labelledby={`student-tab-${t.id}`} className="mg-student-tabs__panel" hidden={tab !== t.id}>
          {t.content}
        </div>
      ))}
    </>
  );
}
