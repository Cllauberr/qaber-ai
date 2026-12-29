import type { AnalyzeRequest, Result } from './types';

export async function analyze(request: AnalyzeRequest, signal: AbortSignal): Promise<Result> {
  let response: Response;
  try {
    response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error('Sem conexão com o servidor. Verifique se ele está rodando.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    // no 422 o FastAPI devolve uma lista em detail
    throw new Error(
      typeof body?.detail === 'string'
        ? body.detail
        : response.status === 422
          ? 'O pedido tem algum campo vazio ou longo demais. Revise e tente de novo.'
          : 'O servidor não respondeu como esperado. Verifique se ele está rodando.',
    );
  }
  return response.json();
}
