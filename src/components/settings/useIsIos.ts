'use client';

import { useEffect, useState } from 'react';
import { isIos } from '@/lib/push/client';

/** iPhone/iPad (depois de montar; no servidor é sempre falso). */
export function useIsIos(): boolean {
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(isIos()), []);
  return ios;
}
