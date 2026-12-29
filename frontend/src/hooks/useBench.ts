import { useEffect, useRef, useState } from 'react';
import { analyze } from '../api';
import { KEY, loadSheets, MAX_SHEETS, saveSheets } from '../lib/storage';
import type { AnalyzeRequest, Sheet } from '../types';

export interface Pending {
  request: AnalyzeRequest;
  replaces?: string;
}

export function useBench() {
  const [sheets, setSheets] = useState<Sheet[]>(loadSheets);
  const [pending, setPending] = useState<Pending | null>(null);
  const [failed, setFailed] = useState<(Pending & { message: string }) | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => saveSheets(sheets), [sheets]);

  useEffect(() => {
    // outra aba alterou as fichas
    const sync = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) setSheets(loadSheets());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  async function run(request: AnalyzeRequest, replaces?: string): Promise<boolean> {
    if (controller.current) return false;
    const current = new AbortController();
    controller.current = current;
    setFailed(null);
    setPending({ request, replaces });
    try {
      const result = await analyze(request, current.signal);
      const sheet: Sheet = { id: crypto.randomUUID?.() ?? String(Date.now()), createdAt: new Date().toISOString(), request, result };
      setSheets((all) => [sheet, ...all.filter((s) => s.id !== replaces)].slice(0, MAX_SHEETS));
      return true;
    } catch (error) {
      if (!current.signal.aborted) {
        setFailed({ request, replaces, message: error instanceof Error ? error.message : 'Algo deu errado.' });
      }
      return false;
    } finally {
      controller.current = null;
      setPending(null);
    }
  }

  return {
    sheets,
    pending,
    failed,
    run,
    cancel: () => controller.current?.abort(),
    remove: (id: string) => setSheets((all) => all.filter((s) => s.id !== id)),
    clear: () => setSheets([]),
  };
}
