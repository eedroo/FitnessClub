'use client';

import { useEffect } from 'react';
import { refreshCoachTasks } from '@/actions/coach-reports';

/** R49: ao abrir um relatório que estava por ler, tira-o dos pedidos do coach no Hoje (sem mostrar nada). */
export function RefreshCoachTasks() {
  useEffect(() => {
    void refreshCoachTasks();
  }, []);
  return null;
}
