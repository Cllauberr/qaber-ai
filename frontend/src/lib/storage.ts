import { MODES } from '../content';
import type { Sheet } from '../types';

// trocar a versão se o formato de Sheet mudar
export const KEY = 'qaber:fichas:v1';
export const MAX_SHEETS = 30;

const isSheet = (value: unknown): value is Sheet => {
  const sheet = value as Sheet | null;
  return Boolean(sheet?.id && sheet.request?.message && sheet.result?.status && sheet.result.mode in MODES);
};

export function loadSheets(): Sheet[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(data) ? data.filter(isSheet) : [];
  } catch {
    return [];
  }
}

export function saveSheets(sheets: Sheet[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(sheets));
  } catch {
    // sem espaço ou navegação privada
  }
}
